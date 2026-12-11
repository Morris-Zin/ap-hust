"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { localizePath } from "@/i18n/config";
import { ListeningPlayer } from "@/components/exam/ListeningPlayer";
import { Passage } from "@/components/exam/Passage";
import { PartQuestions, type Reveal } from "@/components/exam/Questions";
import { DRILLS } from "@/lib/exam/drills";
import { fmt } from "@/lib/exam/fmt";
import { useLocale, useStrings } from "@/lib/exam/strings";
import type { ExamPart, Responses } from "@/lib/exam/types";

type Demo = typeof import("@/lib/exam/demo/ielts-1") & { isCorrect: typeof import("@/lib/exam/demo/score").isCorrect };

export function DrillScreen() {
  const id = useSearchParams().get("id") ?? DRILLS[0].id;
  const drill = DRILLS.find((d) => d.id === id) ?? DRILLS[0];
  return <DrillView key={drill.id} drill={drill} />;
}

function DrillView({ drill }: { drill: (typeof DRILLS)[number] }) {
  const t = useStrings();
  const locale = useLocale();
  const [demo, setDemo] = useState<Demo | null>(null);
  const [answers, setAnswers] = useState<Responses>({});
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    Promise.all([import("@/lib/exam/demo/ielts-1"), import("@/lib/exam/demo/score")]).then(([a, b]) => setDemo({ ...a, isCorrect: b.isCorrect }));
  }, []);

  const part: ExamPart | null = useMemo(() => {
    const p = demo?.test.parts.find((x) => x.id === drill.partId);
    if (!p) return null;
    return {
      ...p,
      questions: p.questions.filter((q) => q.number >= drill.from && q.number <= drill.to),
      groups: p.groups?.filter((g) => g.from >= drill.from && g.to <= drill.to) ?? null,
    };
  }, [demo, drill]);

  const reveal = useMemo(() => {
    if (!checked || !part || !demo) return undefined;
    const r: Record<string, Reveal> = {};
    for (const q of part.questions) {
      const k = demo.key[q.id];
      r[q.id] = { correct: demo.isCorrect(k.answer, answers[q.id]), answer: Array.isArray(k.answer) ? k.answer[0] : k.answer, explanation: k.explanation };
    }
    return r;
  }, [checked, part, demo, answers]);

  const score = reveal ? Object.values(reveal).filter((r) => r.correct).length : 0;
  const total = part?.questions.length ?? 0;

  const check = () => {
    setChecked(true);
    requestAnimationFrame(() => scrollTo({ top: 0, behavior: "smooth" }));
  };
  useEffect(() => {
    if (!reveal) return;
    const prev = Number(localStorage.getItem(`aph.drill.${drill.id}`) ?? -1);
    if (score > prev) localStorage.setItem(`aph.drill.${drill.id}`, String(score));
  }, [reveal, score, drill.id]);

  const onAnswer = useCallback((qid: string, v: string) => setAnswers((a) => ({ ...a, [qid]: v })), []);
  const meta = t.practice.drills[drill.id as keyof typeof t.practice.drills];

  return (
    <div className="container-page max-w-6xl py-8 lg:py-10">
      <Link href={localizePath(locale, "/practice/")} className="press inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M13 8H3m4-4L3 8l4 4" /></svg>
        {t.practice.done}
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{t.skills[drill.skill]}</p>
          <h1 className="headline mt-2 text-[30px]">{meta.title}</h1>
        </div>
        {reveal && (
          <div className="animate-pop flex items-center gap-3 rounded-chip bg-card py-1.5 pl-1.5 pr-4 shadow-[var(--shadow-hair)]">
            <span className={`grid size-9 place-items-center rounded-full text-[14px] font-semibold tabular text-white ${score === total ? "bg-success" : score >= total / 2 ? "bg-ink" : "bg-danger"}`}>{score}</span>
            <span className="text-[14px] font-medium text-ink">{fmt(t.practice.score, { c: score, n: total })}</span>
          </div>
        )}
      </div>

      {!part ? (
        <div className="mt-8 h-64 animate-pulse rounded-panel bg-paper-2" />
      ) : (
        <div className={`mt-8 grid gap-8 ${drill.skill === "reading" ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : "max-w-3xl"}`}>
          {drill.skill === "reading" && part.passage && (
            <div className="scroll-thin rounded-panel bg-card p-6 shadow-[var(--shadow-hair)] md:p-8 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
              <Passage src={part.passage} />
            </div>
          )}
          <div>
            {drill.skill === "listening" && (
              <div className="mb-8">
                <ListeningPlayer key={part.id + drill.id} partId={part.id + drill.id} audioUrl={part.audio_url} transcript={part.transcript} />
              </div>
            )}
            <PartQuestions part={part} answers={answers} onAnswer={onAnswer} reveal={reveal} />
            <div className="mt-8 flex gap-3">
              {reveal ? (
                <button type="button" onClick={() => { setAnswers({}); setChecked(false); }} className="press h-11 rounded-chip bg-ink px-6 text-[15px] font-medium text-paper">
                  {t.practice.tryAgain}
                </button>
              ) : (
                <button type="button" onClick={check} className="press h-11 rounded-chip bg-accent px-6 text-[15px] font-medium text-white">
                  {t.practice.check}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
