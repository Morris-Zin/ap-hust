import { Badge, Card, LinkButton, cn } from "@/components/ui";
import { fmt, getDict, localizePath, type Locale } from "@/i18n";
import { PRICES, YEARLY_PER_MONTH, YEARLY_SAVING_PCT } from "@/lib/marketing/pricing";
import { FaqList } from "./faq-list";
import { CheckList } from "./landing";
import { ProCheckout } from "./pro-checkout";
import { SectionHead } from "./section-head";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function PricingPage({ locale }: { locale: Locale }) {
  const d = getDict(locale);
  const t = d.pricing;
  const L = (p: string) => localizePath(locale, p);

  return (
    <>
      <SiteHeader locale={locale} path="/pricing/" />
      <main className="flex-1">
        {/* Billing state lives in two radio inputs; CSS :has() swaps prices. Zero JS. */}
        <div className="billing">
          <section className="relative overflow-hidden pb-20 pt-16 sm:pt-24">
            <div aria-hidden className="rule-grid pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]" />
            <div className="container-page flex flex-col items-center text-center">
              <p className="rise eyebrow">{t.eyebrow}</p>
              <h1 className="rise headline mt-5 max-w-[16ch] text-display-lg" style={{ "--d": "60ms" } as React.CSSProperties}>
                {t.title}
              </h1>
              <p className="rise mt-6 max-w-[52ch] text-lg leading-relaxed text-ink-2" style={{ "--d": "120ms" } as React.CSSProperties}>
                {t.sub}
              </p>

              <fieldset className="rise mt-10" style={{ "--d": "180ms" } as React.CSSProperties}>
                <legend className="sr-only">Billing period</legend>
                <div className="relative grid h-11 grid-cols-2 rounded-chip bg-paper-2 p-1 text-sm font-medium shadow-[inset_0_0_0_1px_var(--color-line)]">
                  <span aria-hidden className="bill-thumb absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-chip bg-card shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_var(--color-line)]" />
                  <label className="relative z-10 flex cursor-pointer items-center justify-center px-5 text-muted transition-colors has-[:checked]:text-ink">
                    <input type="radio" name="billing" value="monthly" className="sr-only" id="bill-monthly" />
                    {t.monthly}
                  </label>
                  <label className="relative z-10 flex cursor-pointer items-center justify-center gap-2 px-5 text-muted transition-colors has-[:checked]:text-ink">
                    <input type="radio" name="billing" value="yearly" className="sr-only" id="bill-yearly" defaultChecked />
                    {t.yearly}
                    <span className="rounded-chip bg-accent-soft px-1.5 py-0.5 text-[0.68rem] text-accent-ink">-{YEARLY_SAVING_PCT}%</span>
                  </label>
                </div>
              </fieldset>
            </div>

            <div className="container-page rise mt-12 grid max-w-[980px] gap-4 md:grid-cols-2" style={{ "--d": "240ms" } as React.CSSProperties}>
              {/* Free */}
              <Card className="flex flex-col p-8">
                <h2 className="text-lg font-semibold tracking-tight">{t.free.name}</h2>
                <p className="mt-1 text-sm text-muted">{t.free.blurb}</p>
                <p className="mt-8 flex h-14 items-baseline gap-2">
                  <span className="text-6xl font-semibold tracking-tighter">{t.free.price}</span>
                  <span className="text-sm text-muted">{t.free.per}</span>
                </p>
                <p className="mt-2 h-5 text-sm text-muted">&nbsp;</p>
                <LinkButton href={L("/signup/")} variant="outline" size="lg" className="mt-8 w-full">
                  {t.free.cta}
                </LinkButton>
                <hr className="my-8 border-line" />
                <CheckList items={t.free.highlights} />
              </Card>

              {/* Pro */}
              <Card tone="ink" className="relative flex flex-col overflow-hidden p-8 shadow-[var(--shadow-float)]">
                <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/25 blur-[90px]" />
                <div className="relative flex items-center justify-between">
                  <h2 className="text-lg font-semibold tracking-tight">{t.pro.name}</h2>
                  <Badge tone="accent">{t.pro.badge}</Badge>
                </div>
                <p className="relative mt-1 text-sm text-paper/55">{t.pro.blurb}</p>
                <p className="relative mt-8 flex h-14 items-baseline gap-2">
                  <span className="text-6xl font-semibold tabular-nums tracking-tighter">
                    $<span className="price-roll inline-grid overflow-hidden">
                      <span className="yearly-only">{YEARLY_PER_MONTH}</span>
                      <span className="monthly-only">{PRICES.monthly}</span>
                    </span>
                  </span>
                  <span className="text-sm text-paper/55">{t.pro.perMonth}</span>
                </p>
                <p className="relative mt-2 h-5 text-sm text-paper/55">
                  <span className="yearly-only">{fmt(t.pro.billedYearly, { total: `$${PRICES.yearly}` })}</span>
                  <span className="monthly-only">{t.pro.billedMonthly}</span>
                </p>
                <div className="relative mt-8">
                  <span className="yearly-only block">
                    <ProCheckout locale={locale} plan="pro_yearly" label={t.pro.cta} loadingLabel={t.pro.ctaLoading} signupHref={L("/signup/")} className="w-full" />
                  </span>
                  <span className="monthly-only block">
                    <ProCheckout locale={locale} plan="pro_monthly" label={t.pro.cta} loadingLabel={t.pro.ctaLoading} signupHref={L("/signup/")} className="w-full" />
                  </span>
                </div>
                <hr className="relative my-8 border-paper/10" />
                <p className="relative mb-4 text-sm font-medium text-paper/60">{t.pro.everythingFree}</p>
                <CheckList items={t.pro.highlights} dark className="relative" />
              </Card>
            </div>
            <p className="mt-8 flex items-center justify-center gap-2 text-xs text-muted">
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <rect x="3" y="7" width="10" height="7" rx="2" />
                <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
              </svg>
              {t.secure}
            </p>
          </section>
        </div>

        {/* Comparison */}
        <section className="border-t border-line py-24">
          <div className="container-page max-w-[980px]">
            <h2 className="headline text-display-sm">{t.compareTitle}</h2>
            <div className="mt-10 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line-strong">
                    <th scope="col" className="w-1/2 py-3 font-medium text-muted">{t.feature}</th>
                    <th scope="col" className="py-3 text-center font-semibold">{t.free.name}</th>
                    <th scope="col" className="py-3 text-center font-semibold">{t.pro.name}</th>
                  </tr>
                </thead>
                {t.groups.map((g) => (
                  <tbody key={g.group}>
                    <tr>
                      <th scope="colgroup" colSpan={3} className="pb-2 pt-8 eyebrow font-normal">
                        {g.group}
                      </th>
                    </tr>
                    {g.rows.map((r) => (
                      <tr key={r.label} className="border-b border-line transition-colors hover:bg-paper-2/60">
                        <th scope="row" className="py-3.5 pr-4 font-normal text-ink-2">{r.label}</th>
                        <Cell v={r.free} yes={t.included} no={t.notIncluded} />
                        <Cell v={r.pro} yes={t.included} no={t.notIncluded} strong />
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </div>
        </section>

        <section className="border-t border-line py-24">
          <div className="container-page grid max-w-[980px] gap-12 md:grid-cols-[1fr_1.6fr]">
            <SectionHead eyebrow={d.faq.eyebrow} title={t.faqTitle} />
            <FaqList items={t.faq} />
          </div>
        </section>
      </main>
      <SiteFooter locale={locale} path="/pricing/" />
    </>
  );
}

function Cell({ v, yes, no, strong }: { v: string | boolean; yes: string; no: string; strong?: boolean }) {
  return (
    <td className={cn("py-3.5 text-center", strong && "font-medium")}>
      {v === true ? (
        <svg role="img" aria-label={yes} viewBox="0 0 16 16" className="mx-auto size-4 text-success" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
        </svg>
      ) : v === false ? (
        <span aria-label={no} className="text-line-strong">—</span>
      ) : (
        v
      )}
    </td>
  );
}
