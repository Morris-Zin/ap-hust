import { Logo } from "@/components/ui";
import { LocaleSwitch } from "@/components/marketing/locale-switch";
import { getDict, localizePath, type Locale } from "@/i18n";
import { AuthForm } from "./auth-form";

/** Split-screen auth page: form on the left, product panel on the right. */
export function AuthShell({ locale, mode }: { locale: Locale; mode: "login" | "signup" }) {
  const d = getDict(locale);
  const t = d.auth;
  const L = (p: string) => localizePath(locale, p);
  const path = mode === "login" ? "/login/" : "/signup/";

  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo href={L("/")} />
          <LocaleSwitch locale={locale} path={path} label={d.nav.language} />
        </div>
        <main className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-14">
          <h1 className="rise headline text-display-sm">{mode === "login" ? t.loginTitle : t.signupTitle}</h1>
          <p className="rise mt-3 text-ink-2" style={{ "--d": "50ms" } as React.CSSProperties}>
            {mode === "login" ? t.loginSub : t.signupSub}
          </p>
          <div className="rise mt-9" style={{ "--d": "100ms" } as React.CSSProperties}>
            <AuthForm
              mode={mode}
              locale={locale}
              t={t}
              hrefs={{
                other: L(mode === "login" ? "/signup/" : "/login/"),
                afterAuth: L("/dashboard/"),
                login: L("/login/"),
              }}
            />
          </div>
        </main>
      </div>

      <aside className="relative hidden overflow-hidden bg-ink p-12 text-paper lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[560px] rounded-full bg-accent/25 blur-[140px]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_70%_30%,black,transparent_70%)]" />
        <p className="eyebrow relative !text-paper/40">AP Hust</p>

        <div className="relative">
          {/* Score card */}
          <div className="mb-12 w-full max-w-sm rounded-card bg-ink-soft p-6 shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_30px_60px_-20px_rgb(0_0_0/0.6)]">
            <div className="flex items-center justify-between text-xs text-paper/50" lang="en">
              <span>IELTS Academic · Full mock</span>
              <span className="font-mono">2h 44m</span>
            </div>
            <div className="mt-6 grid grid-cols-4 gap-3" lang="en">
              {[
                ["L", "8.0"],
                ["R", "7.5"],
                ["W", "6.5"],
                ["S", "7.0"],
              ].map(([k, v], i) => (
                <div key={k} className="rounded-field bg-ink p-3 text-center shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
                  <p className="text-[0.65rem] text-paper/45">{k}</p>
                  <p className="rise mt-1 text-xl font-semibold tabular-nums" style={{ "--d": `${300 + i * 80}ms` } as React.CSSProperties}>
                    {v}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between rounded-field bg-accent px-4 py-3 text-white">
              <span className="text-sm font-medium">{d.mock.band}</span>
              <span className="text-2xl font-semibold tabular-nums">7.5</span>
            </div>
          </div>

          <h2 className="headline max-w-[16ch] text-display-sm">{t.panelTitle}</h2>
          <ul className="mt-8 grid gap-3 text-sm text-paper/75">
            {t.panelPoints.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span className="grid size-5 place-items-center rounded-full bg-paper/10" aria-hidden>
                  <svg viewBox="0 0 12 12" className="size-3 text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 6.2 5 8.5l4.5-5" />
                  </svg>
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-paper/35">{d.footer.disclaimer}</p>
      </aside>
    </div>
  );
}
