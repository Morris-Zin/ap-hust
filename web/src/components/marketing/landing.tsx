import Link from "next/link";
import { Arrow, Badge, Card, LinkButton, cn } from "@/components/ui";
import { fmt, getDict, localizePath, type Dict, type Locale } from "@/i18n";
import { PRICES, YEARLY_PER_MONTH, YEARLY_SAVING_PCT } from "@/lib/marketing/pricing";
import { FaqList } from "./faq-list";
import { HeroMock } from "./hero-mock";
import { SectionHead } from "./section-head";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function Landing({ locale }: { locale: Locale }) {
  const d = getDict(locale);
  const L = (p: string) => localizePath(locale, p);

  return (
    <>
      <SiteHeader locale={locale} path="/" />
      <main className="flex-1">
        {/* ------------------------------------------------ Hero */}
        <section className="relative overflow-hidden pb-24 pt-16 sm:pt-24">
          <div aria-hidden className="rule-grid pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)] opacity-60" />
          <div className="container-page flex flex-col items-center text-center">
            <Link href={L("/#exams")} className="rise group mb-8 inline-flex items-center gap-2 rounded-chip bg-card py-1 pl-1 pr-3 text-xs font-medium text-ink-2 shadow-[var(--shadow-hair),var(--shadow-lift)] transition-shadow hover:shadow-[0_0_0_1px_var(--color-line-strong),var(--shadow-lift)]">
              <Badge tone="hsk" className="h-6">HSK</Badge>
              {d.hero.badge}
              <svg viewBox="0 0 16 16" className="size-3 transition-transform duration-150 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 4l4 4-4 4" />
              </svg>
            </Link>
            <h1 className="rise headline max-w-[14ch] text-display-xl" style={{ "--d": "60ms" } as React.CSSProperties}>
              {d.hero.titleA} <em className="serif text-accent">{d.hero.titleEm}</em> {d.hero.titleB}
            </h1>
            <p className="rise mt-7 max-w-[54ch] text-lg leading-relaxed text-ink-2" style={{ "--d": "120ms" } as React.CSSProperties}>
              {d.hero.sub}
            </p>
            <div className="rise mt-9 flex flex-col items-center gap-3 sm:flex-row" style={{ "--d": "180ms" } as React.CSSProperties}>
              <LinkButton href={L("/signup/")} size="lg" variant="ink">
                {d.hero.ctaPrimary}
                <Arrow />
              </LinkButton>
              <LinkButton href={L("/pricing/")} size="lg" variant="outline">
                {d.hero.ctaSecondary}
              </LinkButton>
            </div>
            <p className="rise mt-4 text-xs text-muted" style={{ "--d": "220ms" } as React.CSSProperties}>
              {d.hero.note}
            </p>
          </div>
          <div className="container-page rise mt-16 sm:mt-20" style={{ "--d": "300ms" } as React.CSSProperties}>
            <HeroMock t={d.mock} />
          </div>
        </section>

        {/* ------------------------------------------------ Exams */}
        <section id="exams" className="scroll-mt-20 border-t border-line py-24 sm:py-32">
          <div className="container-page">
            <SectionHead eyebrow={d.exams.eyebrow} title={d.exams.title} sub={d.exams.sub} />
            <div className="mt-14 grid gap-4 md:grid-cols-3">
              {(["ielts", "sat", "hsk"] as const).map((id) => {
                const e = d.exams.items[id];
                return (
                  <Card key={id} className="group relative flex flex-col overflow-hidden p-7 transition-[box-shadow,transform] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-hair),var(--shadow-float)]">
                    <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1", id === "ielts" && "bg-ielts", id === "sat" && "bg-sat", id === "hsk" && "bg-hsk")} />
                    <div className="flex items-start justify-between">
                      <ExamGlyph id={id} />
                      <Badge tone={id}>{e.scale}</Badge>
                    </div>
                    <h3 className="mt-8 text-2xl font-semibold tracking-tight">{e.name}</h3>
                    <p className="mt-1 text-sm text-muted">{e.detail}</p>
                    <ul className="mt-6 flex flex-wrap gap-1.5">
                      {e.parts.map((p) => (
                        <li key={p} className="rounded-chip bg-paper-2 px-2.5 py-1 text-xs text-ink-2">
                          {p}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-auto pt-8 text-xs text-muted">
                      {e.parts.length} {d.exams.sections}
                    </p>
                  </Card>
                );
              })}
            </div>
            <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted">
              <Badge>{d.exams.soon}</Badge> {d.exams.more}
            </p>
          </div>
        </section>

        {/* ------------------------------------------------ Features (bento) */}
        <section id="features" className="scroll-mt-20 bg-paper-2/60 py-24 sm:py-32">
          <div className="container-page">
            <SectionHead eyebrow={d.features.eyebrow} title={d.features.title} />
            <div className="mt-14 grid gap-4 md:grid-cols-6">
              <Feature className="md:col-span-4" title={d.features.ai.title} body={d.features.ai.body}>
                <BandCard t={d.mock} />
              </Feature>
              <Feature className="md:col-span-2" title={d.features.real.title} body={d.features.real.body}>
                <TimerVisual />
              </Feature>
              <Feature className="md:col-span-2" title={d.features.explain.title} body={d.features.explain.body}>
                <ExplainVisual />
              </Feature>
              <Feature className="md:col-span-4" title={d.features.progress.title} body={d.features.progress.body}>
                <ProgressVisual days={d.features.week} />
              </Feature>
              <Feature className="md:col-span-3" title={d.features.fast.title} body={d.features.fast.body}>
                <FastVisual label={d.features.firstLoad} />
              </Feature>
              <Feature className="md:col-span-3" title={d.features.lang.title} body={d.features.lang.body}>
                <LangVisual />
              </Feature>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ How it works */}
        <section className="py-24 sm:py-32">
          <div className="container-page">
            <SectionHead eyebrow={d.how.eyebrow} title={d.how.title} />
            <ol className="mt-14 grid gap-px overflow-hidden rounded-panel bg-line shadow-[var(--shadow-hair)] md:grid-cols-3">
              {d.how.steps.map((s, i) => (
                <li key={s.title} className="flex flex-col bg-card p-8">
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                  <h3 className="mt-10 text-xl font-semibold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------ Question types (dark band) */}
        <section className="bg-ink py-24 text-paper sm:py-28">
          <div className="container-page grid items-end gap-12 md:grid-cols-[1fr_1.3fr]">
            <div>
              <p className="eyebrow !text-paper/45">{d.types.eyebrow}</p>
              <h2 className="headline mt-4 text-display-md">{d.types.title}</h2>
            </div>
            <ul className="flex flex-wrap gap-2" lang="en">
              {d.types.list.map((x) => (
                <li key={x} className="rounded-chip px-3.5 py-2 text-sm text-paper/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] transition-colors duration-150 hover:bg-paper hover:text-ink">
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------ Pricing teaser */}
        <section className="py-24 sm:py-32">
          <div className="container-page">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <SectionHead eyebrow={d.pricingTeaser.eyebrow} title={d.pricingTeaser.title} />
              <LinkButton href={L("/pricing/")} variant="outline" className="shrink-0">
                {d.pricingTeaser.cta}
                <Arrow />
              </LinkButton>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-2">
              <Card className="p-8">
                <p className="text-sm font-medium text-muted">{d.pricing.free.name}</p>
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tracking-tighter">{d.pricing.free.price}</span>
                  <span className="text-sm text-muted">{d.pricing.free.per}</span>
                </p>
                <CheckList items={d.pricing.free.highlights} className="mt-8" />
              </Card>
              <Card tone="ink" className="relative overflow-hidden p-8">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-paper/60">{d.pricing.pro.name}</p>
                  <Badge tone="accent">{fmt(d.pricing.save, { n: YEARLY_SAVING_PCT })}</Badge>
                </div>
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tracking-tighter">${YEARLY_PER_MONTH}</span>
                  <span className="text-sm text-paper/55">
                    {d.pricing.pro.perMonth} · {fmt(d.pricing.pro.billedYearly, { total: `$${PRICES.yearly}` })}
                  </span>
                </p>
                <CheckList items={d.pricing.pro.highlights.slice(0, 4)} className="mt-8" dark />
              </Card>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-line py-24 sm:py-32">
          <div className="container-page grid gap-12 md:grid-cols-[1fr_1.6fr]">
            <SectionHead eyebrow={d.faq.eyebrow} title={d.faq.title} />
            <FaqList items={d.faq.items} />
          </div>
        </section>

        {/* ------------------------------------------------ Final CTA */}
        <section className="pb-24">
          <div className="container-page">
            <div className="relative overflow-hidden rounded-panel bg-ink px-8 py-20 text-center text-paper sm:px-16">
              <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 size-[480px] -translate-x-1/2 rounded-full bg-accent/30 blur-[120px]" />
              <h2 className="headline relative mx-auto max-w-[18ch] text-display-lg">{d.cta.title}</h2>
              <p className="relative mx-auto mt-5 max-w-[48ch] text-paper/65">{d.cta.sub}</p>
              <LinkButton href={L("/signup/")} size="lg" variant="light" className="relative mt-9">
                {d.cta.button}
                <Arrow />
              </LinkButton>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter locale={locale} path="/" />
    </>
  );
}

/* ================================================================== */

function Feature({ title, body, className, children }: { title: string; body: string; className?: string; children: React.ReactNode }) {
  return (
    <Card className={cn("flex flex-col overflow-hidden", className)}>
      <div className="relative flex min-h-56 flex-1 items-center justify-center overflow-hidden border-b border-line bg-paper/60 p-6">{children}</div>
      <div className="p-7">
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
        <p className="mt-1.5 max-w-[52ch] text-sm leading-relaxed text-ink-2">{body}</p>
      </div>
    </Card>
  );
}

export function CheckList({ items, className, dark }: { items: string[]; className?: string; dark?: boolean }) {
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {items.map((x) => (
        <li key={x} className={cn("flex gap-3 text-sm", dark ? "text-paper/85" : "text-ink-2")}>
          <svg viewBox="0 0 16 16" className={cn("mt-0.5 size-4 shrink-0", dark ? "text-accent" : "text-success")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
          </svg>
          {x}
        </li>
      ))}
    </ul>
  );
}

function ExamGlyph({ id }: { id: "ielts" | "sat" | "hsk" }) {
  const map = {
    ielts: { ch: "Aa", cls: "bg-ielts" },
    sat: { ch: "∑", cls: "bg-sat" },
    hsk: { ch: "汉", cls: "bg-hsk" },
  }[id];
  return (
    <span className={cn("grid size-12 place-items-center rounded-[14px] text-xl font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]", map.cls)} aria-hidden>
      {map.ch}
    </span>
  );
}

function BandCard({ t }: { t: Dict["mock"] }) {
  const scores = [7.0, 7.5, 6.5, 7.0];
  return (
    <div className="w-full max-w-md rounded-card bg-card p-5 shadow-[var(--shadow-hair),var(--shadow-lift)]">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-muted">{t.band}</p>
          <p className="text-5xl font-semibold tabular-nums tracking-tighter">7.0</p>
        </div>
        <Badge tone="success" dot>
          +0.5
        </Badge>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {t.criteria.map((c, i) => (
          <div key={c} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 text-xs">
            <span className="text-ink-2" lang="en">{c}</span>
            <span className="font-mono tabular-nums">{scores[i].toFixed(1)}</span>
            <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-paper-2">
              <span
                className="fill-bar block h-full rounded-full bg-ink"
                style={{ width: `${(scores[i] / 9) * 100}%`, "--d": `${200 + i * 90}ms` } as React.CSSProperties}
              />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TimerVisual() {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-40 place-items-center">
      <svg viewBox="0 0 110 110" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="55" cy="55" r={r} fill="none" stroke="var(--color-line)" strokeWidth="5" />
        <circle cx="55" cy="55" r={r} fill="none" stroke="var(--color-accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * 0.31} />
      </svg>
      <div className="text-center">
        <p className="font-mono text-3xl font-medium tabular-nums tracking-tight">
          41<span className="caret">:</span>18
        </p>
        <p className="eyebrow mt-1">Reading</p>
      </div>
    </div>
  );
}

function ExplainVisual() {
  return (
    <div className="w-full max-w-xs space-y-2 text-xs" lang="en">
      <div className="flex items-center gap-2 rounded-field bg-danger-soft px-3 py-2.5 text-danger">
        <span className="font-semibold">✕</span> You chose: <b>Not given</b>
      </div>
      <div className="flex items-center gap-2 rounded-field bg-success-soft px-3 py-2.5 text-success">
        <span className="font-semibold">✓</span> Answer: <b>True</b>
      </div>
      <p className="rounded-field bg-card px-3 py-2.5 leading-relaxed text-ink-2 shadow-[var(--shadow-hair)]">
        “…mangrove soils were found to hold <mark className="rounded-[3px] bg-accent-soft px-0.5 text-ink">several times more carbon</mark> than…”
      </p>
    </div>
  );
}

function ProgressVisual({ days }: { days: string[] }) {
  const vals = [5.5, 6, 6, 6.5, 6.5, 7, 7.5];
  return (
    <div className="flex h-40 w-full max-w-lg items-end gap-3">
      {vals.map((v, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-2">
          <span className="font-mono text-[0.65rem] tabular-nums text-muted">{v.toFixed(1)}</span>
          <span
            className={cn("grow-y w-full rounded-[6px]", i === vals.length - 1 ? "bg-accent" : "bg-ink/85")}
            style={{ height: `${((v - 4) / 5) * 100}px`, "--d": `${i * 70}ms` } as React.CSSProperties}
          />
          <span className="max-w-full truncate text-[0.65rem] text-muted">{days[i]}</span>
        </div>
      ))}
    </div>
  );
}

function FastVisual({ label }: { label: string }) {
  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      {[
        { name: "AP Hust", kb: FIRST_LOAD_KB, w: 14, cls: "bg-success" },
        { name: "Typical exam site", kb: 2400, w: 100, cls: "bg-line-strong" },
      ].map((r) => (
        <div key={r.name} className="text-xs">
          <div className="mb-1.5 flex justify-between">
            <span className="font-medium" lang="en">{r.name}</span>
            <span className="font-mono tabular-nums text-muted">
              ~{r.kb} KB {label}
            </span>
          </div>
          <span className="block h-2 overflow-hidden rounded-full bg-paper-2">
            <span className={cn("fill-bar block h-full rounded-full", r.cls)} style={{ width: `${r.w}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Measured from `next build` output for the landing page (gzip, JS + CSS). Update if it drifts. */
const FIRST_LOAD_KB = 120;

function LangVisual() {
  return (
    <div className="flex items-center gap-4">
      <span className="grid size-24 place-items-center rounded-card bg-card text-4xl font-semibold tracking-tight shadow-[var(--shadow-hair),var(--shadow-lift)]" lang="en">
        Aa
      </span>
      <svg viewBox="0 0 24 24" className="size-5 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <path d="M4 9h16l-4-4M20 15H4l4 4" />
      </svg>
      <span className="grid size-24 place-items-center rounded-card bg-ink text-4xl text-paper shadow-[var(--shadow-lift)]" lang="my">
        က
      </span>
    </div>
  );
}


