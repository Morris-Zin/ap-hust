"use client";

import { memo } from "react";
import type { Question } from "@/lib/types";
import type { ExamPart, QuestionGroup, Responses } from "@/lib/exam/types";
import { useStrings } from "@/lib/exam/strings";

export interface Reveal {
  correct: boolean | null;
  answer?: string;
  explanation?: string | null;
}

interface Props {
  part: ExamPart;
  answers: Responses;
  onAnswer: (id: string, value: string) => void;
  flagged?: Set<string>;
  onFlag?: (id: string) => void;
  reveal?: Record<string, Reveal>;
  current?: string;
}

export function groupsOf(part: ExamPart): (QuestionGroup & { questions: Question[] })[] {
  const gs = part.groups?.length
    ? part.groups
    : [{ from: part.questions[0]?.number ?? 1, to: part.questions.at(-1)?.number ?? 1, instructions: part.instructions, options: null }];
  return gs.map((g) => ({ ...g, questions: part.questions.filter((q) => q.number >= g.from && q.number <= g.to) }));
}

export const PartQuestions = memo(function PartQuestions({ part, answers, onAnswer, flagged, onFlag, reveal, current }: Props) {
  const t = useStrings();
  return (
    <div className="space-y-10">
      {groupsOf(part).map((g) => (
        <section key={g.from} aria-labelledby={`g-${part.id}-${g.from}`}>
          <header className="mb-4">
            <h3 id={`g-${part.id}-${g.from}`} className="text-[15px] font-semibold text-ink">
              {t.exam.questions} {g.from === g.to ? g.from : `${g.from}–${g.to}`}
            </h3>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{g.instructions}</p>
          </header>
          {g.options && g.questions[0]?.qtype === "matching" && (
            <dl className="mb-5 grid gap-1.5 rounded-xl bg-paper-2 p-4 text-[14px]">
              {g.options.map((o) => (
                <div key={o.key} className="flex gap-3">
                  <dt className="w-6 shrink-0 font-semibold text-ink">{o.key}</dt>
                  <dd className="text-ink-2">{o.text}</dd>
                </div>
              ))}
            </dl>
          )}
          <ol className={g.questions[0]?.qtype === "gap_fill" ? "space-y-2.5" : "space-y-5"}>
            {g.questions.map((q) => (
              <QuestionRow
                key={q.id}
                q={q}
                value={(answers[q.id] as string) ?? ""}
                onAnswer={onAnswer}
                flagged={flagged?.has(q.id) ?? false}
                onFlag={onFlag}
                reveal={reveal?.[q.id]}
                active={current === q.id}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
});

const TF = ["TRUE", "FALSE", "NOT GIVEN"];
const YN = ["YES", "NO", "NOT GIVEN"];

const QuestionRow = memo(function QuestionRow({
  q,
  value,
  onAnswer,
  flagged,
  onFlag,
  reveal,
  active,
}: {
  q: Question;
  value: string;
  onAnswer: Props["onAnswer"];
  flagged: boolean;
  onFlag?: Props["onFlag"];
  reveal?: Reveal;
  active: boolean;
}) {
  const t = useStrings();
  const locked = !!reveal;
  const state = reveal ? (reveal.correct ? "good" : "bad") : null;

  const num = (
    <span
      className={`grid h-7 min-w-7 shrink-0 place-items-center rounded-lg px-1.5 text-[13px] font-semibold tabular transition-colors ${
        state === "good" ? "bg-success text-white" : state === "bad" ? "bg-danger text-white" : active ? "bg-ink text-paper" : "bg-paper-2 text-ink"
      }`}
    >
      {q.number}
    </span>
  );

  const flag = onFlag && !locked && (
    <button
      type="button"
      onClick={() => onFlag(q.id)}
      aria-pressed={flagged}
      aria-label={flagged ? t.exam.unflag : t.exam.flag}
      title={flagged ? t.exam.unflag : t.exam.flag}
      className={`press grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-opacity ${
        flagged ? "text-warning opacity-100" : "text-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
      }`}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill={flagged ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 8 2a6 6 0 0 0 3.6-1.2.5.5 0 0 1 .4.8V15a1 1 0 0 1-.4.8A6 6 0 0 1 16 17c-3 0-5-2-8-2a6 6 0 0 0-4 1.5" />
      </svg>
    </button>
  );

  const feedback = reveal && (
    <div className={`mt-2.5 animate-enter rounded-lg px-3 py-2 text-[13px] leading-relaxed ${reveal.correct ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>
      <span className="font-semibold">{reveal.correct ? t.exam.correct : `${t.exam.answer}: ${reveal.answer ?? "–"}`}</span>
      {reveal.explanation && <span className="text-ink-2"> · {reveal.explanation}</span>}
    </div>
  );

  if (q.qtype === "gap_fill" || q.qtype === "short_answer") {
    const [before, after] = q.prompt.includes("___") ? q.prompt.split("___") : [q.prompt + " ", ""];
    return (
      <li id={`q-${q.id}`} className="group scroll-mt-24">
        <div className="flex items-start gap-3">
          {num}
          <label className="flex-1 pt-[3px] text-[15px] leading-[1.9] text-ink">
            {before}
            <input
              value={value}
              disabled={locked}
              onChange={(e) => onAnswer(q.id, e.target.value)}
              autoComplete="off"
              spellCheck={false}
              aria-label={`${t.exam.question} ${q.number}`}
              className={`mx-1 inline-block h-8 w-44 max-w-full rounded-md border bg-card px-2.5 align-middle text-[15px] outline-none transition-[border-color,box-shadow] duration-150 focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-soft)] ${
                state === "good" ? "border-success" : state === "bad" ? "border-danger" : "border-line-strong"
              }`}
            />
            {after}
          </label>
          {flag}
        </div>
        {feedback && <div className="pl-10">{feedback}</div>}
      </li>
    );
  }

  const choices =
    q.qtype === "tfng" ? TF.map((k) => ({ key: k, text: "" }))
    : q.qtype === "ynng" ? YN.map((k) => ({ key: k, text: "" }))
    : (q.options ?? []);
  const compact = q.qtype !== "mcq";

  return (
    <li id={`q-${q.id}`} className="group scroll-mt-24">
      <div className="flex items-start gap-3">
        {num}
        <div className="min-w-0 flex-1">
          <p className="pt-[3px] text-[15px] leading-relaxed text-ink">{q.prompt}</p>
          <div role="radiogroup" aria-label={`${t.exam.question} ${q.number}`} className={compact ? "mt-2.5 flex flex-wrap gap-1.5" : "mt-3 grid gap-1.5"}>
            {choices.map((o) => {
              const on = value === o.key;
              const isAnswer = reveal && reveal.answer === o.key;
              return (
                <button
                  key={o.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={locked}
                  onClick={() => onAnswer(q.id, on ? "" : o.key)}
                  className={`press flex items-center gap-3 rounded-lg text-left text-[14px] ${compact ? "h-8 px-3 font-medium" : "min-h-11 px-3 py-2"} ${
                    isAnswer ? "bg-success-soft text-success shadow-[inset_0_0_0_1.5px_var(--color-success)]"
                    : on && reveal ? "bg-danger-soft text-danger shadow-[inset_0_0_0_1.5px_var(--color-danger)]"
                    : on ? "bg-accent-soft text-ink shadow-[inset_0_0_0_1.5px_var(--color-accent)]"
                    : "bg-card text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:bg-paper-2"
                  }`}
                >
                  {!compact && (
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-[12px] font-semibold ${on ? "bg-accent text-white" : "bg-paper-2 text-ink-2"}`}>{o.key}</span>
                  )}
                  <span>{compact ? o.key : o.text}</span>
                </button>
              );
            })}
          </div>
          {feedback}
        </div>
        {flag}
      </div>
    </li>
  );
});
