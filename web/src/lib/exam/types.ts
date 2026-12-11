// UI-side extensions of the shared API contract (src/lib/types.ts).
// `groups` and `transcript` are proposed optional additions to Part in the core.
import type { Option, Part, Question, TestContent } from "@/lib/types";

export type Skill = "listening" | "reading" | "writing" | "speaking";
export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

export interface QuestionGroup {
  from: number;
  to: number;
  instructions: string;
  options: Option[] | null;
}

export type ExamPart = Part & {
  groups?: QuestionGroup[] | null;
  transcript?: string | null;
};

export type ExamTest = Omit<TestContent, "parts"> & { parts: ExamPart[] };

export type Responses = Record<string, unknown>;

export interface SpeakingResponse {
  transcript: string;
  audio_url?: string;
  seconds?: number;
}

export type { Question, Option };
