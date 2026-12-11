import Link from "next/link";
import { getDict, type Locale } from "@/i18n";
import { localizePath } from "@/i18n/config";
import { IELTS_MOCKS, SECTION_META } from "@/lib/exam/catalog";
import { SKILLS } from "@/lib/exam/types";

const ICON: Record<string, string> = {
  listening: "M3 14v-3a9 9 0 0 1 18 0v3M3 14a2 2 0 0 1 2-2h1v7H5a2 2 0 0 1-2-2zm18 0a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z",
  reading: "M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zm20 0h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z",
  writing: "M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z",
  speaking: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3",
};

/** Zero-JS page: everything here is static HTML. */
export function TestsScreen({ locale }: { locale: Locale }) {
  const t = getDict(locale).app;
  const L = (p: string) => localizePath(locale, p);
  const [featured, ...rest] = IELTS_MOCKS;
  return (
    <div className="container-page max-w-5xl py-10 lg:py-14">
      <p className="eyebrow">IELTS Academic</p>
      <h1 className="headline mt-3 text-display-sm">{t.tests.title}</h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-2">{t.tests.sub}</p>

      <section className="rise mt-10 overflow-hidden rounded-panel bg-card shadow-[var(--shadow-hair),var(--shadow-lift)]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line p-6 md:p-8">
          <div>
            <span className="inline-flex h-6 items-center rounded-chip bg-success-soft px-2.5 text-[12px] font-medium text-success">{t.tests.free}</span>
            <h2 className="mt-3 text-[24px] font-semibold tracking-tight text-ink">{featured.title}</h2>
            <p className="mt-1 text-[14px] text-ink-2">{featured.blurb}</p>
          </div>
          <p className="max-w-xs text-[13px] leading-relaxed text-muted">{t.tests.takeFull}</p>
        </div>
        <ul className="grid divide-y divide-line md:grid-cols-4 md:divide-x md:divide-y-0">
          {SKILLS.map((s, i) => (
            <li key={s}>
              <Link
                href={L(`/exam/?test=${featured.id}&section=${s}`)}
                prefetch={false}
                className="group flex h-full flex-col gap-6 p-6 transition-colors duration-150 hover:bg-paper md:p-7"
                style={{ ["--d" as string]: `${i * 60}ms` }}
              >
                <span className="grid size-10 place-items-center rounded-field bg-paper-2 text-ink transition-colors duration-150 group-hover:bg-ink group-hover:text-paper">
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICON[s]} /></svg>
                </span>
                <div>
                  <p className="text-[17px] font-semibold text-ink">{t.skills[s]}</p>
                  <p className="mt-1 text-[13px] text-muted tabular">
                    {SECTION_META[s].minutes} {t.exam.min} · {SECTION_META[s].questions} {t.exam.questions.toLowerCase()}
                  </p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1.5 text-[14px] font-medium text-ink">
                  {t.tests.start}
                  <svg viewBox="0 0 16 16" className="size-4 transition-transform duration-150 ease-[var(--ease-out)] group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ul className="mt-6 grid gap-3 md:grid-cols-3">
        {rest.map((m, i) => (
          <li key={m.id} className="rise rounded-card bg-card p-6 shadow-[var(--shadow-hair)]" style={{ ["--d" as string]: `${120 + i * 60}ms` }}>
            <div className="flex items-center justify-between">
              <span className="inline-flex h-6 items-center gap-1 rounded-chip bg-ink px-2.5 text-[12px] font-medium text-paper">
                <svg viewBox="0 0 16 16" className="size-3" fill="currentColor" aria-hidden><path d="M4 7V5a4 4 0 1 1 8 0v2h.5A1.5 1.5 0 0 1 14 8.5v5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 13.5v-5A1.5 1.5 0 0 1 3.5 7zm2 0h4V5a2 2 0 1 0-4 0z" /></svg>
                {t.tests.locked}
              </span>
              <span className="text-[12px] text-muted">{t.tests.soon}</span>
            </div>
            <h3 className="mt-4 text-[16px] font-semibold text-ink">{m.title}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{m.blurb}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
