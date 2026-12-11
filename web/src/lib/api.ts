// Thin typed client for the Rust core API. No dependencies, no runtime cost.
import type {
  AttemptResult,
  AttemptSummary,
  Exam,
  Locale,
  Me,
  MeUpdate,
  Progress,
  StartedAttempt,
  TestContent,
  TestSummary,
} from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

let locale: Locale = "en";

/** Localised fields (names, explanations, feedback) come back in this locale. */
export function setApiLocale(l: Locale) {
  locale = l;
}

let tokenProvider: () => Promise<string | null> = async () => null;

/** Register how to get the current access token (set once by the auth layer). */
export function setTokenProvider(fn: () => Promise<string | null>) {
  tokenProvider = fn;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await tokenProvider();
  const headers: Record<string, string> = { "accept-language": locale };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let code = "http_error";
    let message = res.statusText;
    try {
      const err = await res.json();
      code = err.error ?? code;
      message = err.message ?? message;
    } catch {}
    throw new ApiError(res.status, code, message);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  exams: () => request<Exam[]>("GET", "/v1/exams"),
  tests: (examId: string) => request<TestSummary[]>("GET", `/v1/exams/${examId}/tests`),
  test: (testId: string) => request<TestContent>("GET", `/v1/tests/${testId}`),
  startAttempt: (testId: string) =>
    request<StartedAttempt>("POST", "/v1/attempts", { test_id: testId }),
  saveAnswers: (attemptId: string, answers: Record<string, unknown>) =>
    request<void>("PUT", `/v1/attempts/${attemptId}/answers`, { answers }),
  submit: (attemptId: string) => request<AttemptResult>("POST", `/v1/attempts/${attemptId}/submit`),
  attempt: (attemptId: string) => request<AttemptResult>("GET", `/v1/attempts/${attemptId}`),
  me: () => request<Me>("GET", "/v1/me"),
  updateMe: (patch: MeUpdate) => request<Me>("PATCH", "/v1/me", patch),
  myAttempts: () => request<AttemptSummary[]>("GET", "/v1/me/attempts"),
  progress: () => request<Progress>("GET", "/v1/me/progress"),
  checkout: (plan: "pro_monthly" | "pro_yearly") =>
    request<{ url: string }>("POST", "/v1/billing/checkout", { plan }),
  billingPortal: () => request<{ url: string }>("POST", "/v1/billing/portal"),
};
