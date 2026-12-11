"use client";

import { useState } from "react";
import { Arrow, buttonClass } from "@/components/ui";

type Plan = "pro_monthly" | "pro_yearly";

/**
 * "Get Pro" button. Supabase and the API client are loaded only on click,
 * so the pricing page ships almost no JS. Signed-out visitors go to sign-up
 * with the plan remembered; signed-in ones go straight to Stripe Checkout.
 */
export function ProCheckout({ plan, label, loadingLabel, signupHref, className }: { plan: Plan; label: string; loadingLabel: string; signupHref: string; className?: string }) {
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    try {
      const [{ supabase }, { api }] = await Promise.all([import("@/lib/supabase"), import("@/lib/api")]);
      const { data } = await supabase().auth.getSession();
      if (!data.session) {
        window.location.assign(`${signupHref}?plan=${plan}`);
        return;
      }
      const { url } = await api.checkout(plan);
      window.location.assign(url);
    } catch {
      window.location.assign(`${signupHref}?plan=${plan}`);
    }
  }

  return (
    <button type="button" onClick={go} disabled={busy} aria-busy={busy} className={buttonClass("primary", "lg", className)}>
      {busy ? (
        <>
          <Spinner />
          {loadingLabel}
        </>
      ) : (
        <>
          {label}
          <Arrow />
        </>
      )}
    </button>
  );
}

export function Spinner() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 animate-spin" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
