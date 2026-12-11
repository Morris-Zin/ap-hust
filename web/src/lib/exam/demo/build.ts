// Tiny builders so the demo fixture stays readable. Produces API-shaped data.
import type { Option, Question, QuestionType } from "@/lib/types";
import type { ExamPart, QuestionGroup } from "../types";

export type Key = Record<string, { answer: string | string[]; explanation?: string }>;

export const opts = (...texts: string[]): Option[] =>
  texts.map((text, i) => ({ key: String.fromCharCode(65 + i), text }));

export const roman = (...texts: string[]): Option[] =>
  texts.map((text, i) => ({ key: ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"][i], text }));

interface QSpec {
  qtype: QuestionType;
  prompt: string;
  answer: string | string[];
  explanation?: string;
  options?: Option[] | null;
  max_words?: number | null;
  min_words?: number | null;
}

export function makePart(
  key: Key,
  base: Omit<ExamPart, "questions" | "groups"> & { groups?: (QuestionGroup & { qs: QSpec[] })[] },
): ExamPart {
  const questions: Question[] = [];
  const groups: QuestionGroup[] = [];
  for (const g of base.groups ?? []) {
    g.qs.forEach((q, i) => {
      const number = g.from + i;
      const id = `${base.id}-q${number}`;
      questions.push({
        id,
        number,
        qtype: q.qtype,
        prompt: q.prompt,
        options: q.options ?? g.options ?? null,
        min_words: q.min_words ?? null,
        max_words: q.max_words ?? null,
        points: 1,
      });
      key[id] = { answer: q.answer, explanation: q.explanation };
    });
    groups.push({ from: g.from, to: g.to, instructions: g.instructions, options: g.options });
  }
  return { ...base, groups, questions };
}
