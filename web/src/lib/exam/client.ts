// Exam data access. Uses the Rust core when NEXT_PUBLIC_API_URL is set,
// otherwise runs fully in the browser against the bundled demo mock
// (code-split: the fixture and scorer only load on exam/results pages).
import { api } from "@/lib/api";
import type { AttemptResult, AttemptSummary, Progress } from "@/lib/types";
import { store, type LocalSummary } from "./store";
import type { ExamTest, Responses } from "./types";

export const DEMO = !process.env.NEXT_PUBLIC_API_URL;

export async function getTest(id: string): Promise<ExamTest> {
  if (!DEMO) return (await api.test(id)) as ExamTest;
  const { tests } = await import("./demo");
  const t = tests[id];
  if (!t) throw new Error("Test not found");
  return t;
}

export async function startAttempt(testId: string, section: string) {
  const existing = store.activeFor(testId, section);
  const draft = existing ? store.draft(existing) : null;
  if (draft) return draft;
  const started = DEMO
    ? { id: `local-${Date.now().toString(36)}`, started_at: new Date().toISOString(), answers: {} }
    : await api.startAttempt(testId);
  const d = { attempt_id: started.id, test_id: testId, section, started_at: started.started_at, answers: started.answers as Responses, flagged: [] };
  store.saveDraft(d);
  return d;
}

let pending: ReturnType<typeof setTimeout> | undefined;
export function saveAnswers(d: Parameters<typeof store.saveDraft>[0]) {
  store.saveDraft(d);
  if (DEMO) return;
  clearTimeout(pending);
  pending = setTimeout(() => api.saveAnswers(d.attempt_id, d.answers).catch(() => {}), 1500);
}

export async function submitAttempt(test: ExamTest, section: string, attemptId: string): Promise<AttemptResult> {
  const d = store.draft(attemptId);
  if (!d) throw new Error("Attempt not found");
  let result: AttemptResult;
  if (DEMO) {
    const { scoreLocally } = await import("./demo/score");
    result = scoreLocally(test, section, d);
  } else {
    clearTimeout(pending);
    await api.saveAnswers(attemptId, d.answers);
    result = await api.submit(attemptId);
  }
  const minutes = Math.max(1, Math.round((Date.now() - Date.parse(d.started_at)) / 60000));
  const summary: LocalSummary = {
    id: result.id,
    test_id: test.id,
    test_title: test.title,
    exam_id: test.exam_id,
    kind: test.kind,
    status: result.status,
    submitted_at: result.submitted_at,
    band: result.band,
    raw: result.raw,
    max: result.max,
    section,
    minutes,
  };
  store.saveResult(result, summary);
  store.clearActive(test.id, section);
  return result;
}

export async function getAttempt(id: string): Promise<AttemptResult | null> {
  const local = store.result(id);
  if (local || DEMO) return local;
  return api.attempt(id);
}

export async function listAttempts(): Promise<(AttemptSummary & { section?: string })[]> {
  if (DEMO) return store.attempts();
  return api.myAttempts();
}

export async function getProgress(): Promise<Progress> {
  if (!DEMO) return api.progress();
  return progressFrom(store.attempts());
}

function progressFrom(all: LocalSummary[]): Progress {
  const days = new Set(all.map((a) => (a.submitted_at ?? "").slice(0, 10)).filter(Boolean));
  let streak = 0;
  const d = new Date();
  if (!days.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (days.has(d.toISOString().slice(0, 10))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  const bySection = new Map<string, { correct: number; max: number; attempts: number }>();
  for (const a of all) {
    const s = bySection.get(a.section) ?? { correct: 0, max: 0, attempts: 0 };
    s.correct += a.raw;
    s.max += a.max;
    s.attempts++;
    bySection.set(a.section, s);
  }
  const banded = all.filter((a) => a.band != null).reverse();
  return {
    streak_days: streak,
    attempts_count: all.length,
    minutes_practised: all.reduce((m, a) => m + a.minutes, 0),
    by_exam: [
      {
        exam_id: "ielts",
        latest_band: banded.at(-1)?.band ?? null,
        best_band: banded.length ? Math.max(...banded.map((a) => a.band!)) : null,
        history: banded.map((a) => ({ date: a.submitted_at!, band: a.band!, section: a.section } as { date: string; band: number })),
      },
    ],
    by_section: [...bySection].map(([section, s]) => ({
      exam_id: "ielts",
      section,
      accuracy: s.max ? s.correct / s.max : 0,
      attempts: s.attempts,
    })),
  };
}
