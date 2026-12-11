"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { localizePath } from "@/i18n/config";
import { fmtBand, overallBand } from "@/lib/exam/band";
import { DRILLS } from "@/lib/exam/drills";
import { fmt } from "@/lib/exam/fmt";
import { getProgress, listAttempts } from "@/lib/exam/client";
import { useLocale, useStrings } from "@/lib/exam/strings";
import { SKILLS, type Skill } from "@/lib/exam/types";
import type { AttemptSummary, Progress } from "@/lib/types";
import { AttemptList } from "./History";
import { TrendChart, type TrendPoint } from "./TrendChart";

type Row = AttemptSummary & { section?: string };
const TARGET = 7;

// Shown (dimmed, labelled) before the learner has any attempts, so the page explains itself.
const SAMPLE: Row[] = (() => {
  const seq: [Skill, number][] = [["reading", 5.5], ["listening", 6], ["writing", 5.5], ["reading", 6], ["speaking", 6], ["listening", 6.5], ["reading", 6.5], ["writing", 6], ["listening", 7], ["reading", 7]];
  const now = Date.now();
  return seq.map(([s, b], i) => ({
    id: `sample-${i}`, test_id: "ielts-academic-1", test_title: "IELTS Academic Mock 1", exam_id: "ielts", kind: "mock", status: "graded",
    submitted_at: new Date(now - (seq.length - i) * 2 * 86400000).toISOString(), band: b, raw: 0, max: 0, section: s,
  }));
})();

export function DashboardScreen() {
  const t = useStrings();
  const locale = useLocale();
  const L = (p: string) => localizePath(locale, p);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  useEffect(() => {
    listAttempts().then(setRows, () => setRows([]));
    getProgress().then(setProgress, () => {});
  }, []);

  const sample = rows != null && rows.length === 0;
  const data = useMemo(() => (sample ? SAMPLE : (rows ?? [])), [sample, rows]);
  const chrono = useMemo(() => [...data].filter((a) => a.band != null && a.section).sort((a, b) => Date.parse(a.submitted_at ?? "") - Date.parse(b.submitted_at ?? "")), [data]);
  const points: TrendPoint[] = chrono.map((a, i) => ({ i, band: a.band!, date: a.submitted_at!, skill: a.section as Skill }));
  const latest = useMemo(() => {
    const m: Partial<Record<Skill, { band: number; best: number; n: number }>> = {};
    for (const a of chrono) {
      const s = a.section as Skill;
      const prev = m[s];
      m[s] = { band: a.band!, best: Math.max(prev?.best ?? 0, a.band!), n: (prev?.n ?? 0) + 1 };
    }
    return m;
  }, [chrono]);
  const have = SKILLS.filter((s) => latest[s]);
  const overall = have.length ? overallBand(have.map((s) => latest[s]!.band)) : null;
  const weakest = [...SKILLS].sort((a, b) => (latest[a]?.band ?? -1) - (latest[b]?.band ?? -1))[0];
  const drill = DRILLS.find((d) => d.skill === weakest) ?? DRILLS[0];

  const stats = sample
    ? { streak: 4, n: SAMPLE.length, minutes: 380 }
    : { streak: progress?.streak_days ?? 0, n: progress?.attempts_count ?? rows?.length ?? 0, minutes: progress?.minutes_practised ?? 0 };

  if (rows == null) return <DashSkeleton />;

  return (
    <div className="container-page max-w-6xl py-10 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{t.dashboard.sub} {fmtBand(TARGET)}</p>
          <h1 className="headline mt-3 text-display-sm">{t.dashboard.greeting}</h1>
        </div>
        {sample && (
          <span className="inline-flex h-7 items-center gap-2 rounded-chip bg-card px-3 text-[12px] font-medium text-ink-2 shadow-[var(--shadow-hair)]">
            <span className="size-1.5 rounded-full bg-accent" />
            {t.dashboard.sample}
          </span>
        )}
      </div>

      {sample && (
        <div className="rise mt-6 flex flex-wrap items-center justify-between gap-4 rounded-panel bg-ink p-6 text-paper md:p-7">
          <div>
            <p className="text-[18px] font-semibold">{t.dashboard.empty}</p>
            <p className="mt-1 text-[14px] text-paper/65">{t.dashboard.emptySub}</p>
          </div>
          <Link href={L("/tests/")} className="press inline-flex h-11 items-center gap-2 rounded-chip bg-accent px-5 text-[15px] font-medium text-white">
            {t.dashboard.start}
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
          </Link>
        </div>
      )}

      <div className={sample ? "pointer-events-none select-none opacity-55 saturate-50" : ""} aria-hidden={sample || undefined}>
        {/* KPI row */}
        <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-panel bg-line shadow-[var(--shadow-hair)] md:grid-cols-4">
          {[
            [t.dashboard.overall, fmtBand(overall), have.length < 4 && have.length ? fmt(t.dashboard.basedOn, { n: have.length }) : ""],
            [t.dashboard.streak, stats.streak, ""],
            [t.dashboard.tests, stats.n, ""],
            [t.dashboard.minutes, stats.minutes, ""],
          ].map(([k, v, note], i) => (
            <div key={String(k)} className="rise bg-card p-5 md:p-6" style={{ ["--d" as string]: `${i * 50}ms` }}>
              <dt className="text-[13px] text-muted">{k}</dt>
              <dd className="mt-2 text-[34px] font-semibold leading-none tracking-[-0.03em] text-ink tabular">{v}</dd>
              {note && <p className="mt-2 text-[12px] text-muted">{note}</p>}
            </div>
          ))}
        </dl>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className="rounded-panel bg-card p-6 shadow-[var(--shadow-hair)] md:p-7">
            <h2 className="text-[15px] font-semibold text-ink">{t.dashboard.trend}</h2>
            <div className="mt-5">
              {points.length ? <TrendChart points={points} target={TARGET} labels={t.skills} targetLabel={t.dashboard.target} /> : <div className="grid h-48 place-items-center text-[14px] text-muted">{t.dashboard.empty}</div>}
            </div>
          </section>

          <section className="rounded-panel bg-card p-6 shadow-[var(--shadow-hair)] md:p-7">
            <h2 className="text-[15px] font-semibold text-ink">{t.dashboard.skills}</h2>
            <ul className="mt-5 space-y-5">
              {SKILLS.map((s, i) => {
                const v = latest[s];
                return (
                  <li key={s}>
                    <div className="flex items-baseline justify-between">
                      <Link href={L(`/exam/?test=ielts-academic-1&section=${s}`)} className="text-[14px] font-medium text-ink hover:text-accent-ink">{t.skills[s]}</Link>
                      <span className="text-[14px] tabular text-ink-2">{v ? fmtBand(v.band) : <span className="text-muted">{t.dashboard.noBand}</span>}</span>
                    </div>
                    <div className="relative mt-2 h-2 rounded-chip bg-paper-2">
                      {v && <div className={`fill-bar h-full rounded-chip ${v.band >= TARGET ? "bg-success" : "bg-ink"}`} style={{ width: `${(v.band / 9) * 100}%`, ["--d" as string]: `${200 + i * 80}ms` }} />}
                      <span className="absolute -top-1 h-4 w-0.5 rounded-full bg-accent" style={{ left: `${(TARGET / 9) * 100}%` }} title={`${t.dashboard.target} ${fmtBand(TARGET)}`} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <Link href={L(`/practice/drill/?id=${drill.id}`)} className="press group mt-7 flex items-center justify-between rounded-card bg-paper p-4 hover:bg-paper-2">
              <div>
                <p className="text-[12px] text-muted">{t.dashboard.continueWith}</p>
                <p className="mt-0.5 text-[14px] font-medium text-ink">{t.practice.drills[drill.id as keyof typeof t.practice.drills].title}</p>
              </div>
              <svg viewBox="0 0 16 16" className="size-4 text-ink transition-transform duration-150 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
            </Link>
          </section>
        </div>

        {!sample && (
          <section className="mt-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold text-ink">{t.dashboard.recent}</h2>
              <Link href={L("/results/")} className="text-[13px] font-medium text-accent-ink">{t.dashboard.viewAll}</Link>
            </div>
            <AttemptList rows={rows} limit={5} />
          </section>
        )}
      </div>
    </div>
  );
}

function DashSkeleton() {
  return (
    <div className="container-page max-w-6xl py-14">
      <div className="h-3 w-48 animate-pulse rounded bg-paper-2" />
      <div className="mt-4 h-10 w-72 animate-pulse rounded bg-paper-2" />
      <div className="mt-8 h-28 animate-pulse rounded-panel bg-paper-2" />
      <div className="mt-6 h-72 animate-pulse rounded-panel bg-paper-2" />
    </div>
  );
}
