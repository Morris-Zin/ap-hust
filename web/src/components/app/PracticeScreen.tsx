import Link from "next/link";
import { getDict, type Locale } from "@/i18n";
import { localizePath } from "@/i18n/config";
import { DRILLS } from "@/lib/exam/drills";
import { DrillBest } from "./DrillBest";

export function PracticeScreen({ locale }: { locale: Locale }) {
  const t = getDict(locale).app;
  const L = (p: string) => localizePath(locale, p);
  const groups = (["reading", "listening"] as const).map((s) => ({ s, drills: DRILLS.filter((d) => d.skill === s) }));
  return (
    <div className="container-page max-w-5xl py-10 lg:py-14">
      <p className="eyebrow">IELTS Academic</p>
      <h1 className="headline mt-3 text-display-sm">{t.practice.title}</h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-2">{t.practice.sub}</p>
      {groups.map(({ s, drills }, gi) => (
        <section key={s} className="mt-10">
          <h2 className="text-[13px] font-medium text-muted">{t.skills[s]}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {drills.map((d, i) => {
              const meta = t.practice.drills[d.id as keyof typeof t.practice.drills];
              return (
                <li key={d.id} className="rise" style={{ ["--d" as string]: `${gi * 120 + i * 40}ms` }}>
                  <Link
                    href={L(`/practice/drill/?id=${d.id}`)}
                    prefetch={false}
                    className="press group flex h-full flex-col rounded-card bg-card p-5 shadow-[var(--shadow-hair)] transition-shadow duration-150 hover:shadow-[var(--shadow-hair),var(--shadow-lift)]"
                  >
                    <div className="flex items-center justify-between text-[12px] text-muted tabular">
                      <span>{t.practice.questions.replace("{n}", String(d.to - d.from + 1))} · {d.minutes} {t.exam.min}</span>
                      <DrillBest id={d.id} total={d.to - d.from + 1} />
                    </div>
                    <h3 className="mt-3 text-[16px] font-semibold text-ink">{meta.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{meta.blurb}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <section className="mt-10 grid gap-3 sm:grid-cols-2">
        {(["writing", "speaking"] as const).map((s) => (
          <Link
            key={s}
            href={L(`/exam/?test=ielts-academic-1&section=${s}`)}
            prefetch={false}
            className="press group flex items-center justify-between rounded-card bg-ink p-6 text-paper"
          >
            <div>
              <p className="text-[16px] font-semibold">{t.skills[s]}</p>
              <p className="mt-1 text-[13px] text-paper/60">{t.practice.fullSection[s]}</p>
            </div>
            <svg viewBox="0 0 16 16" className="size-5 transition-transform duration-150 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
          </Link>
        ))}
      </section>
    </div>
  );
}
