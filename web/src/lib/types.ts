// API contract shared by the web app and the Rust core (core/src/models.rs).
// Keep both sides in sync when changing anything here.

export type ExamId = "ielts" | "sat" | "hsk";
export type Plan = "free" | "pro";
export type Locale = "en" | "my"; // English, Burmese
export type TestKind = "mock" | "practice";

export interface Section {
  slug: string; // ielts: listening | reading | writing | speaking; sat: reading_writing | math; hsk: listening | reading | writing
  name: string;
  duration_minutes: number;
}

export interface Exam {
  id: ExamId;
  name: string;
  description: string;
  sections: Section[];
}

export interface TestSummary {
  id: string;
  exam_id: ExamId;
  title: string;
  kind: TestKind;
  section: string | null; // null for a full mock covering every section
  tier: Plan;
  duration_minutes: number;
  question_count: number;
  locked: boolean; // true when the test needs Pro and the caller doesn't have it
  best_band: number | null;
}

export type QuestionType =
  | "mcq" // response: string (option key)
  | "multi_select" // response: string[]
  | "tfng" // response: "TRUE" | "FALSE" | "NOT GIVEN"
  | "ynng" // response: "YES" | "NO" | "NOT GIVEN"
  | "gap_fill" // response: string
  | "short_answer" // response: string
  | "matching" // response: string (option key)
  | "essay" // response: string
  | "speaking"; // response: { transcript: string; audio_url?: string }

export interface Option {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  number: number;
  qtype: QuestionType;
  prompt: string;
  options: Option[] | null;
  min_words: number | null;
  max_words: number | null;
  points: number;
}

export interface Part {
  id: string;
  section: string;
  order: number;
  title: string;
  instructions: string;
  passage: string | null; // markdown
  audio_url: string | null;
  transcript: string | null; // listening script: TTS fallback when audio_url is null, shown in review
  groups: QuestionGroup[] | null;
  questions: Question[];
}

/** Questions from..to (inclusive, by number) share instructions and an option bank. */
export interface QuestionGroup {
  from: number;
  to: number;
  instructions: string;
  options: Option[] | null;
}

export interface TestContent {
  id: string;
  exam_id: ExamId;
  title: string;
  kind: TestKind;
  tier: Plan;
  duration_minutes: number;
  parts: Part[];
}

export interface StartedAttempt {
  id: string;
  test_id: string;
  started_at: string;
  expires_at: string;
  answers: Record<string, unknown>; // question_id -> response; non-empty when resuming
}

export interface SectionScore {
  section: string;
  raw: number;
  max: number;
  band: number | null;
}

export interface Criterion {
  name: string;
  band: number;
  comment: string;
}

export interface Feedback {
  band: number;
  criteria: Criterion[];
  summary: string;
}

export interface QuestionResult {
  question_id: string;
  response: unknown;
  correct: boolean | null; // null when graded by rubric (essay, speaking)
  points_awarded: number;
  correct_answer: unknown;
  explanation: string | null;
  feedback: Feedback | null;
}

export interface AttemptResult {
  id: string;
  test_id: string;
  status: "in_progress" | "submitted" | "graded";
  started_at: string;
  submitted_at: string | null;
  raw: number;
  max: number;
  band: number | null;
  sections: SectionScore[];
  questions: QuestionResult[];
}

export interface AttemptSummary {
  id: string;
  test_id: string;
  test_title: string;
  exam_id: ExamId;
  kind: TestKind;
  status: AttemptResult["status"];
  submitted_at: string | null;
  band: number | null;
  raw: number;
  max: number;
}

export interface Me {
  id: string;
  email: string | null;
  display_name: string | null;
  plan: Plan;
  subscription_status: string | null;
  current_period_end: string | null;
  target_exam: ExamId | null;
  target_band: number | null;
  locale: Locale;
}

/** Body of PATCH /v1/me. Every field is optional. */
export interface MeUpdate {
  display_name?: string;
  target_exam?: ExamId | null;
  target_band?: number | null;
  locale?: Locale;
}

export interface Progress {
  streak_days: number;
  attempts_count: number;
  minutes_practised: number;
  by_exam: { exam_id: ExamId; latest_band: number | null; best_band: number | null; history: { date: string; band: number }[] }[];
  by_section: { exam_id: ExamId; section: string; accuracy: number; attempts: number }[];
}
