// Lightweight catalog metadata (no question content) for list pages.
export interface MockMeta {
  id: string;
  title: string;
  blurb: string;
  tier: "free" | "pro";
  available: boolean;
}

export const IELTS_MOCKS: MockMeta[] = [
  { id: "ielts-academic-1", title: "Academic Mock 1", blurb: "Leisure centre, botanical gardens, light pollution, seed vaults.", tier: "free", available: true },
  { id: "ielts-academic-2", title: "Academic Mock 2", blurb: "Coastal erosion, memory and sleep, the history of maps.", tier: "pro", available: false },
  { id: "ielts-academic-3", title: "Academic Mock 3", blurb: "Urban farming, coral science, the economics of attention.", tier: "pro", available: false },
  { id: "ielts-general-1", title: "General Training Mock 1", blurb: "Workplace notices, community events, letters.", tier: "pro", available: false },
];

export const SECTION_META = {
  listening: { minutes: 30, questions: 40, parts: 4 },
  reading: { minutes: 60, questions: 40, parts: 3 },
  writing: { minutes: 60, questions: 2, parts: 2 },
  speaking: { minutes: 14, questions: 10, parts: 3 },
} as const;
