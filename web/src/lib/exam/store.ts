// localStorage persistence: drafts (autosave/resume) and, in demo mode, results.
import type { AttemptResult, AttemptSummary } from "@/lib/types";
import type { Responses } from "./types";

const NS = "aph.";
const read = <T,>(k: string): T | null => {
  try {
    const v = localStorage.getItem(NS + k);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(NS + k, JSON.stringify(v));
  } catch {}
};

export interface Draft {
  attempt_id: string;
  test_id: string;
  section: string;
  started_at: string;
  answers: Responses;
  flagged: string[];
}

export type LocalSummary = AttemptSummary & { section: string; minutes: number };

export const store = {
  draft: (id: string) => read<Draft>(`draft.${id}`),
  /** The in-progress attempt for a test section, so a reload resumes it. */
  activeFor: (testId: string, section: string) => read<string>(`active.${testId}.${section}`),
  saveDraft(d: Draft) {
    write(`draft.${d.attempt_id}`, d);
    write(`active.${d.test_id}.${d.section}`, d.attempt_id);
  },
  clearActive(testId: string, section: string) {
    try {
      localStorage.removeItem(`${NS}active.${testId}.${section}`);
    } catch {}
  },
  result: (id: string) => read<AttemptResult>(`result.${id}`),
  saveResult(r: AttemptResult, s: LocalSummary) {
    write(`result.${r.id}`, r);
    const all = (read<LocalSummary[]>("attempts") ?? []).filter((a) => a.id !== r.id);
    all.unshift(s);
    write("attempts", all.slice(0, 200));
  },
  attempts: () => read<LocalSummary[]>("attempts") ?? [],
};
