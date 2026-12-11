"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Arrow, Button, Field, buttonClass, cn } from "@/components/ui";
import { Spinner } from "@/components/marketing/pro-checkout";
import type { Dict, Locale } from "@/i18n";

type Mode = "login" | "signup";

/** Browser-only demo build (no API): any sign-in goes straight into the app. */
const DEMO = !process.env.NEXT_PUBLIC_API_URL;
type Status = { kind: "error" | "info"; text: string } | null;

type Props = {
  mode: Mode;
  locale: Locale;
  t: Dict["auth"];
  /** Localized paths, computed on the server so no i18n code ships here. */
  hrefs: { other: string; afterAuth: string; login: string };
};

/** Same-origin relative paths only, to avoid open redirects. */
function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : null;
}

export function AuthForm({ mode, locale, t, hrefs }: Props) {
  const [busy, setBusy] = useState<null | "email" | "google">(null);
  const [status, setStatus] = useState<Status>(null);
  const [showPw, setShowPw] = useState(false);
  const isSignup = mode === "signup";
  const router = useRouter();

  /** Demo mode: skip auth. router.push keeps any basePath the demo is hosted under. */
  function enterDemo() {
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    router.push(next ?? hrefs.afterAuth);
  }

  // Supabase is imported on first interaction, keeping the page's JS tiny.
  const sb = async () => (await import("@/lib/supabase")).supabase();

  async function afterAuth() {
    const params = new URLSearchParams(window.location.search);
    const plan = params.get("plan");
    const { api, setApiLocale } = await import("@/lib/api");
    setApiLocale(locale);
    // Remember the interface language on the account (best effort).
    await api.updateMe({ locale }).catch(() => {});
    if (plan === "pro_monthly" || plan === "pro_yearly") {
      try {
        const { url } = await api.checkout(plan);
        window.location.assign(url);
        return;
      } catch {
        /* fall through to the app */
      }
    }
    window.location.assign(safeNext(params.get("next")) ?? hrefs.afterAuth);
  }

  function mapError(msg: string) {
    const m = msg.toLowerCase();
    if (m.includes("invalid login")) return t.errors.invalid;
    if (m.includes("already") && m.includes("registered")) return t.errors.exists;
    if (m.includes("password")) return t.errors.weak;
    return t.errors.generic;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (DEMO) return enterDemo();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    if (isSignup && password.length < 8) {
      setStatus({ kind: "error", text: t.errors.weak });
      return;
    }
    setBusy("email");
    setStatus(null);
    try {
      const auth = (await sb()).auth;
      if (isSignup) {
        const { data, error } = await auth.signUp({
          email,
          password,
          options: {
            data: { full_name: String(f.get("name") ?? "").trim() },
            emailRedirectTo: window.location.origin + hrefs.afterAuth,
          },
        });
        if (error) throw error;
        if (!data.session) {
          setStatus({ kind: "info", text: t.checkEmail });
          setBusy(null);
          return;
        }
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      await afterAuth();
    } catch (err) {
      setStatus({ kind: "error", text: mapError(err instanceof Error ? err.message : "") });
      setBusy(null);
    }
  }

  async function google() {
    if (DEMO) return enterDemo();
    setBusy("google");
    setStatus(null);
    try {
      const qs = window.location.search;
      const { error } = await (await sb()).auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + hrefs.afterAuth + qs },
      });
      if (error) throw error;
    } catch {
      setStatus({ kind: "error", text: t.errors.generic });
      setBusy(null);
    }
  }

  async function forgot() {
    const input = document.getElementById("email") as HTMLInputElement | null;
    const email = input?.value.trim();
    if (!email) {
      setStatus({ kind: "error", text: t.enterEmailFirst });
      input?.focus();
      return;
    }
    await (await sb()).auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + hrefs.login }).catch(() => {});
    setStatus({ kind: "info", text: t.resetSent });
  }

  return (
    <div className="flex flex-col">
      <button type="button" onClick={google} disabled={busy !== null} className={buttonClass("outline", "lg", "w-full bg-card")}>
        {busy === "google" ? <Spinner /> : <GoogleMark />}
        {t.google}
      </button>

      <div className="my-6 flex items-center gap-4 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />
        {t.or}
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate={false}>
        {isSignup && <Field label={t.name} name="name" autoComplete="name" placeholder={t.namePlaceholder} required />}
        <Field label={t.email} name="email" id="email" type="email" autoComplete="email" inputMode="email" placeholder={t.emailPlaceholder} required />
        <div className="relative">
          <Field
            label={t.password}
            name="password"
            type={showPw ? "text" : "password"}
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 8 : undefined}
            hint={isSignup ? t.passwordHint : undefined}
            required
            className="[&_input]:pr-12"
            trailing={
              !isSignup && (
                <button type="button" onClick={forgot} className="text-xs font-medium text-muted transition-colors hover:text-ink">
                  {t.forgot}
                </button>
              )
            }
          />
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            aria-label={showPw ? "Hide password" : "Show password"}
            aria-pressed={showPw}
            className="absolute right-2 top-[34px] grid size-9 place-items-center rounded-field text-muted transition-colors hover:bg-paper-2 hover:text-ink"
          >
            <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              <path d="M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6S1.5 10 1.5 10Z" />
              <circle cx="10" cy="10" r="2.5" />
              {showPw && <path d="M3 3l14 14" />}
            </svg>
          </button>
        </div>

        <div aria-live="polite" className="min-h-0">
          {status && (
            <p
              className={cn(
                "rise rounded-field px-3.5 py-3 text-sm",
                status.kind === "error" ? "bg-danger-soft text-danger" : "bg-success-soft text-success",
              )}
            >
              {status.text}
            </p>
          )}
        </div>

        <Button type="submit" variant="ink" size="lg" disabled={busy !== null} className="w-full">
          {busy === "email" ? (
            <>
              <Spinner />
              {t.loading}
            </>
          ) : (
            <>
              {isSignup ? t.signup : t.login}
              <Arrow />
            </>
          )}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        {isSignup ? t.haveAccount : t.noAccount}{" "}
        <Link href={hrefs.other} className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink">
          {isSignup ? t.toLogin : t.toSignup}
        </Link>
      </p>
      {isSignup && <p className="mt-6 text-center text-xs leading-relaxed text-muted">{t.terms}</p>}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}
