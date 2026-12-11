"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { AttemptResult, Feedback, QuestionResult } from "@/lib/types";
import { localizePath } from "@/i18n/config";
import { Markdown } from "@/components/exam/Markdown";
import { fmtBand, nextBand } from "@/lib/exam/band";
import { getAttempt, getTest, listAttempts } from "@/lib/exam/client";
import { drillForType } from "@/lib/exam/drills";
import { fmt } from "@/lib/exam/fmt";
import { useLocale, useStrings } from "@/lib/exam/strings";
import { SKILLS, type ExamTest, type Skill, type SpeakingResponse } from "@/lib/exam/types";
import { BandDial } from "./BandDial";
import { History } from "./History";

export function ResultsScreen() {
  const id = useSearchParams().get("attempt");
  if (!id) return <History />;
  return <Result id={id} />;
}

function Result({ id }: { id: string }) {
  const t = useStrings();
  const locale = useLocale();
  const L = (p: string) => localizePath(locale, p);
  const [res, setRes] = useState<AttemptResult | null | undefined>();
  const [test, setTest] = useState<ExamTest | null>(null);
  const [section, setSection] = useState<Skill | null>(null);

  useEffect(() => {
    getAttempt(id).then(async (r) => {
      setRes(r);
      if (!r) return;
      setTest(await getTest(r.test_id));
      const s = r.sections[0]?.section ?? (await listAttempts()).find((a) => a.id === id)?.section;
      setSection((s as Skill) ?? null);
    }, () => setRes(null));
  }, [id]);

  if (res === null)
    return (
      <div className="container-page max-w-3xl py-20 text-center">
        <p className="text-ink-2">{t.results.notFound}</p>
        <Link href={L("/dashboard/")} className="mt-4 inline-block font-medium text-accent-ink">{t.results.dashboard}</Link>
      </div>
    );
  if (!res || !test || !section) return <ResultSkeleton />;

  const objective = section === "listening" || section === "reading";
  const nextSkill = SKILLS[(SKILLS.indexOf(section) + 1) % 4];
  const nb = objective ? nextBand(section, res.raw, res.max) : null;
  const estimate = !objective;
  const date = res.submitted_at ? new Date(res.submitted_at).toLocaleDateString(locale === "my" ? "my-MM" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

  return (
    <div className="container-page max-w-5xl py-10 lg:py-14">
      <p className="eyebrow">{test.title} · {date}</p>

      {/* Hero */}
      <section className="rise mt-4 grid items-center gap-8 rounded-panel bg-card p-6 shadow-[var(--shadow-hair),var(--shadow-lift)] md:grid-cols-[auto_1fr] md:p-10">
        <BandDial band={res.band} label={estimate ? t.results.estimated : t.results.band} />
        <div>
          <h1 className="headline text-display-sm">
            {t.skills[section]} <em className="serif text-accent">{t.results.title.toLowerCase()}</em>
          </h1>
          {objective && (
            <>
              <p className="mt-3 text-[17px] text-ink-2 tabular">{fmt(t.results.correctOf, { c: res.raw, n: res.max })}</p>
              <div className="mt-4 h-2 overflow-hidden rounded-chip bg-paper-2">
                <div className="fill-bar h-full rounded-chip bg-ink" style={{ width: `${(res.raw / Math.max(1, res.max)) * 100}%` }} />
              </div>
              {nb && <p className="mt-3 text-[13px] text-muted">{fmt(t.results.nextBand, { n: nb.need, b: nb.band.toFixed(1) })}</p>}
            </>
          )}
          {estimate && <p className="mt-3 max-w-md text-[14px] leading-relaxed text-ink-2">{res.questions.find((q) => q.feedback)?.feedback?.summary ?? t.results.noRecording}</p>}
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href={L(`/exam/?test=${test.id}&section=${nextSkill}`)} className="press inline-flex h-10 items-center rounded-chip bg-ink px-5 text-[14px] font-medium text-paper">
              {t.results.next}: {t.skills[nextSkill]}
            </Link>
            <Link href={L(`/exam/?test=${test.id}&section=${section}`)} className="press inline-flex h-10 items-center rounded-chip px-5 text-[14px] font-medium text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
              {t.results.retake}
            </Link>
          </div>
        </div>
      </section>

      {objective && <ObjectiveReview res={res} test={test} section={section} />}
      {section === "writing" && <WritingReview res={res} test={test} />}
      {section === "speaking" && <SpeakingReview res={res} test={test} />}
    </div>
  );
}

/* ── Listening / Reading ───────────────────────── */

function ObjectiveReview({ res, test, section }: { res: AttemptResult; test: ExamTest; section: Skill }) {
  const t = useStrings();
  const locale = useLocale();
  const [filter, setFilter] = useState<"all" | "wrong" | "right">("all");
  const [open, setOpen] = useState<string | null>(null);
  const byId = useMemo(() => new Map(res.questions.map((q) => [q.question_id, q])), [res]);
  const parts = test.parts.filter((p) => p.section === section);

  const types = useMemo(() => {
    const m = new Map<string, { c: number; n: number }>();
    for (const p of parts)
      for (const q of p.questions) {
        const r = byId.get(q.id);
        const k = q.qtype;
        const v = m.get(k) ?? { c: 0, n: 0 };
        v.n++;
        if (r?.correct) v.c++;
        m.set(k, v);
      }
    return [...m].sort((a, b) => a[1].c / a[1].n - b[1].c / b[1].n);
  }, [parts, byId]);
  const weakest = types[0];

  return (
    <>
      <section className="mt-10 grid gap-6 md:grid-cols-[1fr_280px]">
        <div className="rounded-panel bg-card p-6 shadow-[var(--shadow-hair)] md:p-8">
          <h2 className="text-[15px] font-semibold text-ink">{t.results.byType}</h2>
          <ul className="mt-5 space-y-4">
            {types.map(([k, v], i) => (
              <li key={k}>
                <div className="flex items-baseline justify-between text-[14px]">
                  <span className="text-ink">{t.qtypes[k as keyof typeof t.qtypes] ?? k}</span>
                  <span className="tabular text-ink-2">{v.c}/{v.n}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-chip bg-paper-2">
                  <div className={`fill-bar h-full rounded-chip ${v.c / v.n >= 0.75 ? "bg-success" : v.c / v.n >= 0.5 ? "bg-ink" : "bg-danger"}`} style={{ width: `${(v.c / v.n) * 100}%`, ["--d" as string]: `${200 + i * 80}ms` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        {weakest && drillForType[weakest[0]] && (
          <Link
            href={localizePath(locale, `/practice/drill/?id=${section === "listening" && weakest[0] === "gap_fill" ? "notes" : drillForType[weakest[0]]}`)}
            className="press group flex flex-col justify-between rounded-panel bg-ink p-6 text-paper"
          >
            <p className="eyebrow !text-paper/50">{t.results.practiseWeak}</p>
            <div>
              <p className="mt-6 text-[20px] font-semibold leading-snug">{t.qtypes[weakest[0] as keyof typeof t.qtypes]}</p>
              <p className="mt-1 text-[13px] text-paper/60 tabular">{weakest[1].c}/{weakest[1].n}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-accent">
                {t.results.startDrill}
                <svg viewBox="0 0 16 16" className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
              </span>
            </div>
          </Link>
        )}
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[18px] font-semibold tracking-tight text-ink">{t.results.review}</h2>
          <div className="inline-flex rounded-chip bg-paper-2 p-1 text-[13px] shadow-[inset_0_0_0_1px_var(--color-line)]" role="tablist">
            {(["all", "wrong", "right"] as const).map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={`press h-7 rounded-chip px-3 font-medium ${filter === f ? "bg-card text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_var(--color-line)]" : "text-muted hover:text-ink"}`}>
                {f === "all" ? t.results.all : f === "wrong" ? t.results.wrong : t.results.right}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5 space-y-8">
          {parts.map((p) => {
            const qs = p.questions.filter((q) => {
              const r = byId.get(q.id);
              return filter === "all" || (filter === "wrong" ? !r?.correct : r?.correct);
            });
            if (!qs.length) return null;
            return (
              <div key={p.id}>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-[13px] font-medium text-muted">{p.title}</h3>
                  {p.transcript && (
                    <button type="button" onClick={() => setOpen(open === p.id ? null : p.id)} className="press text-[13px] font-medium text-accent-ink">
                      {open === p.id ? t.results.hideTranscript : t.results.showTranscript}
                    </button>
                  )}
                </div>
                {open === p.id && p.transcript && (
                  <div className="mb-4 animate-enter space-y-2 rounded-card bg-paper-2 p-5 text-[14px] leading-relaxed text-ink-2">
                    {p.transcript.split("\n").map((l, i) => {
                      const m = l.match(/^([A-Z ]+):\s*(.*)$/);
                      return <p key={i}>{m ? <><span className="font-semibold text-ink">{m[1][0] + m[1].slice(1).toLowerCase()}:</span> {m[2]}</> : l}</p>;
                    })}
                  </div>
                )}
                <ul className="overflow-hidden rounded-card bg-card shadow-[var(--shadow-hair)]">
                  {qs.map((q, i) => (
                    <ReviewRow key={q.id} n={q.number} prompt={q.prompt} r={byId.get(q.id)} options={q.options} divider={i > 0} />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function ReviewRow({ n, prompt, r, options, divider }: { n: number; prompt: string; r?: QuestionResult; options: { key: string; text: string }[] | null; divider: boolean }) {
  const t = useStrings();
  const ok = !!r?.correct;
  const label = (v: unknown) => {
    if (v == null || v === "") return null;
    const s = String(v);
    const o = options?.find((x) => x.key === s);
    return o ? `${s}. ${o.text}` : s;
  };
  const yours = label(r?.response);
  return (
    <li className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 px-5 py-4 ${divider ? "border-t border-line" : ""}`}>
      <span className={`grid size-7 place-items-center rounded-field text-[12px] font-semibold tabular text-white ${ok ? "bg-success" : "bg-danger"}`}>{n}</span>
      <p className="pt-0.5 text-[14px] leading-relaxed text-ink">{prompt.replace("___", "______")}</p>
      <div className="col-start-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        <span className="text-muted">
          {t.results.yourAnswer}: <span className={ok ? "font-medium text-success" : yours ? "font-medium text-danger line-through decoration-1" : "font-medium text-muted"}>{yours ?? t.results.noAnswer}</span>
        </span>
        {!ok && (
          <span className="text-muted">
            {t.results.correctAnswer}: <span className="font-medium text-ink">{label(r?.correct_answer)}</span>
          </span>
        )}
      </div>
      {r?.explanation && <p className="col-start-2 text-[13px] leading-relaxed text-ink-2">{r.explanation}</p>}
    </li>
  );
}

/* ── Writing / Speaking ───────────────────────── */

function Criteria({ fb }: { fb: Feedback }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {fb.criteria.map((c, i) => (
        <li key={c.name} className="rounded-card bg-paper p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[13px] font-medium text-ink">{c.name}</span>
            <span className="text-[18px] font-semibold tabular text-ink">{fmtBand(c.band)}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-chip bg-paper-2">
            <div className="fill-bar h-full rounded-chip bg-ink" style={{ width: `${(c.band / 9) * 100}%`, ["--d" as string]: `${200 + i * 80}ms` }} />
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{c.comment}</p>
        </li>
      ))}
    </ul>
  );
}

function WritingReview({ res, test }: { res: AttemptResult; test: ExamTest }) {
  const t = useStrings();
  const parts = test.parts.filter((p) => p.section === "writing");
  return (
    <div className="mt-10 space-y-6">
      {parts.map((p) => {
        const r = res.questions.find((q) => q.question_id === p.questions[0]?.id);
        const text = typeof r?.response === "string" ? r.response : "";
        return (
          <section key={p.id} className="rounded-panel bg-card p-6 shadow-[var(--shadow-hair)] md:p-8">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[18px] font-semibold tracking-tight text-ink">{p.title}</h2>
              {r?.feedback && <span className="text-[13px] text-muted">{t.results.estimated} <span className="ml-1 text-[20px] font-semibold tabular text-ink">{fmtBand(r.feedback.band)}</span></span>}
            </div>
            {r?.feedback && <div className="mt-5"><Criteria fb={r.feedback} /></div>}
            <details className="accordion group mt-5 rounded-card bg-paper">
              <summary className="cursor-pointer list-none px-4 py-3 text-[13px] font-medium text-ink-2">{t.results.yourAnswer}</summary>
              <div className="whitespace-pre-wrap px-4 pb-4 text-[14px] leading-relaxed text-ink-2">{text || t.results.noAnswer}</div>
            </details>
            {p.passage && (
              <details className="accordion mt-2 rounded-card bg-paper">
                <summary className="cursor-pointer list-none px-4 py-3 text-[13px] font-medium text-ink-2">{t.results.task}</summary>
                <div className="px-4 pb-4"><Markdown src={p.passage} className="text-[14px] leading-relaxed text-ink-2" /></div>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

function SpeakingReview({ res, test }: { res: AttemptResult; test: ExamTest }) {
  const t = useStrings();
  const fb = res.questions.find((q) => q.feedback)?.feedback;
  const parts = test.parts.filter((p) => p.section === "speaking");
  return (
    <div className="mt-10 space-y-6">
      {fb && <section className="rounded-panel bg-card p-6 shadow-[var(--shadow-hair)] md:p-8"><h2 className="mb-5 text-[18px] font-semibold tracking-tight text-ink">{t.results.criteria}</h2><Criteria fb={fb} /></section>}
      {parts.map((p) => (
        <section key={p.id}>
          <h3 className="mb-2 text-[13px] font-medium text-muted">{p.title}</h3>
          <ul className="overflow-hidden rounded-card bg-card shadow-[var(--shadow-hair)]">
            {p.questions.map((q, i) => {
              const r = res.questions.find((x) => x.question_id === q.id)?.response as SpeakingResponse | null;
              return (
                <li key={q.id} className={`px-5 py-4 ${i ? "border-t border-line" : ""}`}>
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-[14px] font-medium text-ink">{q.prompt}</p>
                    {r?.seconds ? <span className="shrink-0 text-[12px] text-muted tabular">{fmt(t.results.duration, { s: r.seconds })}</span> : null}
                  </div>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{r?.transcript || <span className="text-muted">{t.results.noRecording}</span>}</p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div className="container-page max-w-5xl py-14">
      <div className="h-3 w-40 animate-pulse rounded bg-paper-2" />
      <div className="mt-4 h-56 animate-pulse rounded-panel bg-paper-2" />
      <div className="mt-10 h-40 animate-pulse rounded-panel bg-paper-2" />
    </div>
  );
}
