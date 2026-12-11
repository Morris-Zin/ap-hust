"use client";

import { fmt } from "@/lib/exam/fmt";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SECTION_META } from "@/lib/exam/catalog";
import { getTest, saveAnswers, startAttempt, submitAttempt } from "@/lib/exam/client";
import { countWords } from "@/lib/exam/estimate";
import type { Draft } from "@/lib/exam/store";
import { useLocale, useStrings } from "@/lib/exam/strings";
import { localizePath } from "@/i18n/config";
import type { ExamTest, Skill, SpeakingResponse } from "@/lib/exam/types";
import { ListeningPlayer } from "./ListeningPlayer";
import { Markdown } from "./Markdown";
import { Passage } from "./Passage";
import { PartQuestions } from "./Questions";
import { SpeakingPane } from "./SpeakingPane";
import { Timer } from "./Timer";

export function ExamRunner() {
  const params = useSearchParams();
  const testId = params.get("test") ?? "ielts-academic-1";
  const section = (params.get("section") ?? "reading") as Skill;
  const t = useStrings();
  const locale = useLocale();
  const L = (p: string) => localizePath(locale, p);
  const router = useRouter();

  const [test, setTest] = useState<ExamTest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [partIdx, setPartIdx] = useState(0);
  const [current, setCurrent] = useState<string | undefined>();
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getTest(testId).then(setTest, (e) => setError(String(e.message ?? e)));
  }, [testId]);

  const parts = useMemo(() => test?.parts.filter((p) => p.section === section) ?? [], [test, section]);
  const part = parts[partIdx];
  const minutes = SECTION_META[section]?.minutes ?? 60;
  const deadline = draft ? Date.parse(draft.started_at) + minutes * 60_000 : 0;

  // Persist every change (localStorage now, API debounced).
  const first = useRef(true);
  useEffect(() => {
    if (!draft) return;
    if (first.current) {
      first.current = false;
      return;
    }
    saveAnswers(draft);
  }, [draft]);

  const begin = async () => {
    const d = await startAttempt(testId, section);
    setDraft(d);
  };

  const onAnswer = useCallback((id: string, value: unknown) => {
    setDraft((d) => (d ? { ...d, answers: { ...d.answers, [id]: value } } : d));
    setCurrent(id);
  }, []);
  const onFlag = useCallback((id: string) => {
    setDraft((d) => (d ? { ...d, flagged: d.flagged.includes(id) ? d.flagged.filter((f) => f !== id) : [...d.flagged, id] } : d));
  }, []);
  const flagged = useMemo(() => new Set(draft?.flagged ?? []), [draft?.flagged]);

  const submit = useCallback(async () => {
    if (!test || !draft || submitting) return;
    setSubmitting(true);
    try {
      saveAnswers(draft);
      const r = await submitAttempt(test, section, draft.attempt_id);
      router.push(L(`/results/?attempt=${encodeURIComponent(r.id)}`));
    } catch (e) {
      setSubmitting(false);
      setError(String((e as Error).message));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [test, draft, section, router, submitting]);

  const goTo = (qid: string) => {
    const pi = parts.findIndex((p) => p.questions.some((q) => q.id === qid));
    if (pi >= 0) setPartIdx(pi);
    setCurrent(qid);
    requestAnimationFrame(() => document.getElementById(`q-${qid}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  // Keyboard: Alt+← / Alt+→ moves between parts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      if (e.key === "ArrowRight") setPartIdx((i) => Math.min(parts.length - 1, i + 1));
      if (e.key === "ArrowLeft") setPartIdx((i) => Math.max(0, i - 1));
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [parts.length]);

  if (error) return <Centered><p className="text-ink-2">{error}</p><Link href={L("/tests/")} className="mt-4 text-accent">{t.exam.backToTests}</Link></Centered>;
  if (!test) return <Skeleton />;
  if (!draft) return <Intro test={test} section={section} minutes={minutes} onBegin={begin} />;

  const all = parts.flatMap((p) => p.questions);
  const answeredCount = all.filter((q) => isAnswered(draft.answers[q.id])).length;

  return (
    <div className="flex h-dvh flex-col bg-paper">
      {/* Top bar */}
      <header className="z-20 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-card/90 px-4 backdrop-blur-md">
        <Link href={L("/tests/")} className="press grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-paper-2" aria-label={t.exam.exit} title={t.exam.exitSaved}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </Link>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[14px] font-semibold text-ink">{t.skills[section]}</p>
          <p className="hidden truncate text-[12px] text-muted sm:block">{test.title}</p>
        </div>
        <div className="mx-auto">
          <Timer deadline={deadline} onExpire={submit} />
        </div>
        <span className="hidden text-[13px] text-muted tabular sm:block">{fmt(t.exam.answeredOf, { a: answeredCount, n: all.length })}</span>
        <button type="button" onClick={() => setConfirm(true)} className="press h-9 rounded-full bg-ink px-4 text-[14px] font-medium text-paper">
          {t.exam.submit}
        </button>
      </header>

      {/* Body */}
      <main className="min-h-0 flex-1">
        {section === "reading" && <ReadingBody parts={parts} partIdx={partIdx} draft={draft} onAnswer={onAnswer} onFlag={onFlag} flagged={flagged} current={current} />}
        {section === "listening" && part && (
          <div className="scroll-thin h-full overflow-y-auto">
            <div className="mx-auto max-w-3xl px-5 py-8">
              <div className="sticky top-0 z-10 -mx-5 bg-paper/90 px-5 pb-4 pt-2 backdrop-blur-md">
                <p className="mb-3 text-[13px] text-muted">{part.title} · {part.instructions}</p>
                <ListeningPlayer key={part.id} partId={part.id} audioUrl={part.audio_url} transcript={part.transcript} />
              </div>
              <div key={part.id} className="animate-enter pt-4">
                <PartQuestions part={part} answers={draft.answers} onAnswer={onAnswer} onFlag={onFlag} flagged={flagged} current={current} />
              </div>
            </div>
          </div>
        )}
        {section === "writing" && part && (
          <WritingBody key={part.id} part={part} value={(draft.answers[part.questions[0].id] as string) ?? ""} onChange={(v) => onAnswer(part.questions[0].id, v)} />
        )}
        {section === "speaking" && part && (
          <div className="scroll-thin h-full overflow-y-auto">
            <SpeakingPane
              key={part.id}
              part={part}
              answers={draft.answers}
              onAnswer={(id, v: SpeakingResponse) => onAnswer(id, v)}
              onPartDone={() => (partIdx < parts.length - 1 ? setPartIdx(partIdx + 1) : setConfirm(true))}
            />
          </div>
        )}
      </main>

      {/* Bottom navigation */}
      <nav className="z-20 flex shrink-0 items-stretch gap-1 border-t border-line bg-card px-2 py-2" aria-label={t.exam.navigator}>
        <div className="scroll-thin flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {parts.map((p, i) => {
            const done = p.questions.filter((q) => isAnswered(draft.answers[q.id])).length;
            const active = i === partIdx;
            return (
              <div key={p.id} className={`flex shrink-0 items-center rounded-xl transition-colors duration-200 ${active ? "bg-paper-2" : ""}`}>
                <button type="button" onClick={() => setPartIdx(i)} className="press flex h-10 items-center gap-2 rounded-xl px-3 text-[13px]">
                  <span className="font-semibold text-ink">{p.title}</span>
                  {!active && <span className="text-muted tabular">{done}/{p.questions.length}</span>}
                </button>
                {active && section !== "writing" && section !== "speaking" && (
                  <div className="flex items-center gap-1 pr-2">
                    {p.questions.map((q) => {
                      const a = isAnswered(draft.answers[q.id]);
                      const f = flagged.has(q.id);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => goTo(q.id)}
                          aria-label={`${t.exam.question} ${q.number}${a ? `, ${t.exam.answered}` : ""}${f ? `, ${t.exam.flagged}` : ""}`}
                          className={`press relative grid h-8 w-8 place-items-center rounded-lg text-[12px] font-semibold tabular ${
                            current === q.id ? "bg-ink text-paper" : a ? "bg-card text-ink shadow-[inset_0_0_0_1.5px_var(--color-ink)]" : "bg-card text-muted shadow-[inset_0_0_0_1px_var(--color-line-strong)]"
                          }`}
                        >
                          {q.number}
                          {f && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-warning ring-2 ring-card" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" disabled={partIdx === 0} onClick={() => setPartIdx(partIdx - 1)} aria-label={t.exam.prev} className="press grid h-10 w-10 place-items-center rounded-xl text-ink hover:bg-paper-2 disabled:opacity-30">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <button type="button" disabled={partIdx === parts.length - 1} onClick={() => setPartIdx(partIdx + 1)} aria-label={t.exam.next} className="press grid h-10 w-10 place-items-center rounded-xl bg-ink text-paper disabled:opacity-30">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </div>
      </nav>

      {confirm && (
        <ConfirmSubmit
          unanswered={all.length - answeredCount}
          flagged={draft.flagged.length}
          onCancel={() => setConfirm(false)}
          onSubmit={submit}
          submitting={submitting}
          onReview={(qid) => {
            setConfirm(false);
            goTo(qid);
          }}
          firstOpen={all.find((q) => !isAnswered(draft.answers[q.id]))?.id ?? draft.flagged[0]}
        />
      )}
    </div>
  );
}

const isAnswered = (v: unknown) => (typeof v === "string" ? v.trim().length > 0 : v != null && v !== "");

/* ── Reading: resizable split view ───────────────────────────── */

function ReadingBody({ parts, partIdx, draft, onAnswer, onFlag, flagged, current }: {
  parts: ExamTest["parts"];
  partIdx: number;
  draft: Draft;
  onAnswer: (id: string, v: string) => void;
  onFlag: (id: string) => void;
  flagged: Set<string>;
  current?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const onDown = (e: React.PointerEvent) => {
    const el = box.current;
    if (!el) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const pct = Math.min(70, Math.max(30, ((ev.clientX - r.left) / r.width) * 100));
      el.style.setProperty("--split", `${pct}%`);
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };
  return (
    <div ref={box} className="flex h-full flex-col [--split:52%] md:flex-row">
      <div className="scroll-thin min-h-0 shrink-0 overflow-y-auto border-b border-line max-md:h-[45%] md:w-(--split) md:border-b-0">
        {/* All passages stay mounted so highlights persist across parts. */}
        {parts.map((p, i) => (
          <article key={p.id} hidden={i !== partIdx} className="mx-auto max-w-[68ch] px-6 py-8 md:px-10">
            <p className="mb-6 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">{p.title} · {p.instructions}</p>
            {p.passage && <Passage src={p.passage} />}
          </article>
        ))}
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        onPointerDown={onDown}
        className="group relative hidden w-2 shrink-0 cursor-col-resize md:block"
      >
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-line transition-colors group-hover:bg-accent" />
        <span className="absolute left-1/2 top-1/2 h-8 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-line-strong transition-colors group-hover:bg-accent" />
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        <div key={parts[partIdx]?.id} className="mx-auto max-w-2xl animate-enter px-6 py-8 md:px-8">
          {parts[partIdx] && <PartQuestions part={parts[partIdx]} answers={draft.answers} onAnswer={onAnswer} onFlag={onFlag} flagged={flagged} current={current} />}
        </div>
      </div>
    </div>
  );
}

/* ── Writing ───────────────────────────── */

function WritingBody({ part, value, onChange }: { part: ExamTest["parts"][number]; value: string; onChange: (v: string) => void }) {
  const t = useStrings();
  const min = part.questions[0]?.min_words ?? 150;
  const words = countWords(value);
  const pct = Math.min(1, words / min);
  return (
    <div className="grid h-full md:grid-cols-2">
      <div className="scroll-thin min-h-0 overflow-y-auto border-b border-line md:border-b-0 md:border-r">
        <div className="mx-auto max-w-[62ch] animate-enter px-6 py-8 md:px-10">
          <p className="mb-5 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">{part.title} · {part.instructions}</p>
          {part.passage && <Markdown src={part.passage} className="text-[15px] leading-relaxed text-ink-2 [&_strong]:text-ink" />}
        </div>
      </div>
      <div className="flex min-h-0 flex-col">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t.writing.placeholder}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          className="scroll-thin min-h-0 flex-1 resize-none bg-card px-6 py-8 text-[16px] leading-[1.8] text-ink outline-none placeholder:text-muted md:px-10"
          aria-label={part.title}
        />
        <div className="flex items-center gap-3 border-t border-line bg-card px-6 py-3 text-[13px] md:px-10">
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-paper-2">
            <div className={`h-full origin-left rounded-full transition-[transform,background-color] duration-300 ${pct >= 1 ? "bg-success" : "bg-muted"}`} style={{ transform: `scaleX(${pct})` }} />
          </div>
          <span className="tabular text-ink-2">{fmt(t.writing.words, { w: words, min })}</span>
          {pct >= 1 && <span className="animate-pop font-medium text-success">{t.writing.minReached}</span>}
        </div>
      </div>
    </div>
  );
}

/* ── Intro, confirm, misc ───────────────────────────── */

function Intro({ test, section, minutes, onBegin }: { test: ExamTest; section: Skill; minutes: number; onBegin: () => void }) {
  const t = useStrings();
  const parts = test.parts.filter((p) => p.section === section);
  const q = parts.reduce((n, p) => n + p.questions.length, 0);
  const [busy, setBusy] = useState(false);
  return (
    <Centered>
      <div className="w-full max-w-lg animate-enter">
        <p className="text-[13px] font-medium text-muted">{test.title}</p>
        <h1 className="mt-1 text-[34px] font-semibold tracking-tight text-ink">{t.skills[section]}</h1>
        <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-line shadow-[var(--shadow-hair)]">
          {[
            [t.exam.time, `${minutes} ${t.exam.min}`],
            [t.exam.partsLabel, parts.length],
            [t.exam.questions, q],
          ].map(([k, v]) => (
            <div key={String(k)} className="bg-card px-4 py-4">
              <dt className="text-[12px] text-muted">{k}</dt>
              <dd className="mt-0.5 text-[20px] font-semibold tabular text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-6 space-y-2.5 text-[14px] leading-relaxed text-ink-2">
          {t.intro[section].map((line) => (
            <li key={line} className="flex gap-3"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted" />{line}</li>
          ))}
        </ul>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            onBegin();
          }}
          className="press mt-8 h-12 w-full rounded-full bg-ink text-[15px] font-medium text-paper disabled:opacity-60"
        >
          {t.exam.begin}
        </button>
        <p className="mt-3 text-center text-[12px] text-muted">{t.exam.autosave}</p>
      </div>
    </Centered>
  );
}

function ConfirmSubmit({ unanswered, flagged, onCancel, onSubmit, onReview, firstOpen, submitting }: {
  unanswered: number;
  flagged: number;
  onCancel: () => void;
  onSubmit: () => void;
  onReview: (qid: string) => void;
  firstOpen?: string;
  submitting: boolean;
}) {
  const t = useStrings();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => e.target === ref.current && onCancel()}
      className="m-auto w-[calc(100%-2rem)] max-w-sm animate-pop rounded-2xl bg-card p-0 text-ink shadow-[var(--shadow-float)] backdrop:bg-black/30 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-6">
        <h2 className="text-[18px] font-semibold tracking-tight">{t.exam.submitTitle}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
          {unanswered > 0 ? fmt(t.exam.unansweredWarn, { n: unanswered }) : t.exam.allAnswered}
          {flagged > 0 && ` ${fmt(t.exam.flaggedNote, { n: flagged })}`}
        </p>
      </div>
      <div className="flex flex-col gap-2 border-t border-line p-4 sm:flex-row-reverse">
        <button type="button" onClick={onSubmit} disabled={submitting} className="press h-10 flex-1 rounded-full bg-ink text-[14px] font-medium text-paper disabled:opacity-60">
          {submitting ? t.exam.scoring : t.exam.submitNow}
        </button>
        {firstOpen && (unanswered > 0 || flagged > 0) ? (
          <button type="button" onClick={() => onReview(firstOpen)} className="press h-10 flex-1 rounded-full text-[14px] font-medium text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
            {t.exam.review}
          </button>
        ) : (
          <button type="button" onClick={onCancel} className="press h-10 flex-1 rounded-full text-[14px] font-medium text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
            {t.exam.keepWorking}
          </button>
        )}
      </div>
    </dialog>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 py-12">{children}</div>;
}

export function Skeleton() {
  return (
    <div className="flex h-dvh flex-col bg-paper">
      <div className="h-14 border-b border-line bg-card" />
      <div className="mx-auto mt-16 w-full max-w-lg space-y-3 px-5">
        <div className="h-4 w-32 animate-pulse rounded bg-paper-2" />
        <div className="h-9 w-56 animate-pulse rounded bg-paper-2" />
        <div className="h-24 animate-pulse rounded-2xl bg-paper-2" />
      </div>
    </div>
  );
}
