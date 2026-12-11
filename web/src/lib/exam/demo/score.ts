// Browser-side scorer for demo mode. Mirrors what the core's submit returns.
import type { AttemptResult, QuestionResult } from "@/lib/types";
import { rawToBand } from "../band";
import { estimateSpeaking, estimateWriting } from "../estimate";
import type { Draft } from "../store";
import type { ExamTest, SpeakingResponse } from "../types";
import { key } from "./ielts-1";

export const normalize = (s: string) =>
  s.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}' -]/gu, " ").replace(/\s+/g, " ").trim();

export function isCorrect(answer: string | string[], response: unknown): boolean {
  if (typeof response !== "string" || !response.trim()) return false;
  const r = normalize(response);
  return (Array.isArray(answer) ? answer : [answer]).some((a) => normalize(a) === r);
}

export function scoreLocally(test: ExamTest, section: string, d: Draft): AttemptResult {
  const parts = test.parts.filter((p) => p.section === section);
  const questions: QuestionResult[] = [];
  let raw = 0;
  let max = 0;
  let band: number | null = null;

  if (section === "listening" || section === "reading") {
    for (const p of parts)
      for (const q of p.questions) {
        const k = key[q.id];
        const ok = k ? isCorrect(k.answer, d.answers[q.id]) : false;
        raw += ok ? 1 : 0;
        max += 1;
        questions.push({
          question_id: q.id,
          response: d.answers[q.id] ?? null,
          correct: ok,
          points_awarded: ok ? 1 : 0,
          correct_answer: Array.isArray(k?.answer) ? k.answer[0] : k?.answer,
          explanation: k?.explanation ?? null,
          feedback: null,
        });
      }
    band = rawToBand(section, raw, max);
  } else if (section === "writing") {
    const bands: number[] = [];
    for (const p of parts)
      for (const q of p.questions) {
        const text = typeof d.answers[q.id] === "string" ? (d.answers[q.id] as string) : "";
        const fb = estimateWriting(text, q.min_words ?? 150, p.order === 1 ? 1 : 2);
        bands.push(fb.band, ...(p.order === 2 ? [fb.band] : [])); // Task 2 counts double
        questions.push({ question_id: q.id, response: text, correct: null, points_awarded: 0, correct_answer: null, explanation: null, feedback: fb });
      }
    band = bands.length ? Math.round((bands.reduce((a, b) => a + b, 0) / bands.length) * 2) / 2 : null;
  } else {
    const transcripts: string[] = [];
    let seconds = 0;
    for (const p of parts)
      for (const q of p.questions) {
        const r = d.answers[q.id] as SpeakingResponse | undefined;
        if (r?.transcript) transcripts.push(r.transcript);
        seconds += r?.seconds ?? 0;
        questions.push({ question_id: q.id, response: r ?? null, correct: null, points_awarded: 0, correct_answer: null, explanation: null, feedback: null });
      }
    const fb = estimateSpeaking(transcripts, seconds);
    band = fb?.band ?? null;
    if (questions[0]) questions[0].feedback = fb;
  }

  const now = new Date().toISOString();
  return {
    id: d.attempt_id,
    test_id: test.id,
    status: "graded",
    started_at: d.started_at,
    submitted_at: now,
    raw,
    max,
    band,
    sections: [{ section, raw, max, band }],
    questions,
  };
}
