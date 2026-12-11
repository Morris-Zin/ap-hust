// Practice drills are focused slices of mock content (one question group each).
import type { Skill } from "./types";

export interface Drill {
  id: string;
  skill: Extract<Skill, "listening" | "reading">;
  testId: string;
  partId: string;
  from: number;
  to: number;
  minutes: number;
}

export const DRILLS: Drill[] = [
  { id: "tfng", skill: "reading", testId: "ielts-academic-1", partId: "r1", from: 1, to: 7, minutes: 8 },
  { id: "summary", skill: "reading", testId: "ielts-academic-1", partId: "r1", from: 8, to: 13, minutes: 7 },
  { id: "headings", skill: "reading", testId: "ielts-academic-1", partId: "r2", from: 14, to: 19, minutes: 8 },
  { id: "mcq", skill: "reading", testId: "ielts-academic-1", partId: "r2", from: 20, to: 23, minutes: 6 },
  { id: "ynng", skill: "reading", testId: "ielts-academic-1", partId: "r3", from: 27, to: 31, minutes: 7 },
  { id: "endings", skill: "reading", testId: "ielts-academic-1", partId: "r3", from: 36, to: 40, minutes: 6 },
  { id: "form", skill: "listening", testId: "ielts-academic-1", partId: "l1", from: 1, to: 10, minutes: 6 },
  { id: "places", skill: "listening", testId: "ielts-academic-1", partId: "l2", from: 16, to: 20, minutes: 6 },
  { id: "discussion", skill: "listening", testId: "ielts-academic-1", partId: "l3", from: 21, to: 25, minutes: 6 },
  { id: "notes", skill: "listening", testId: "ielts-academic-1", partId: "l4", from: 31, to: 40, minutes: 6 },
];

/** Map an IELTS question type to the drill that trains it (for results → practice). */
export const drillForType: Record<string, string> = {
  tfng: "tfng",
  ynng: "ynng",
  gap_fill: "summary",
  matching: "headings",
  mcq: "mcq",
};
