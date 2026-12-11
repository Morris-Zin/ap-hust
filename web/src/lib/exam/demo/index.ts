import { test as ielts1 } from "./ielts-1";
import type { ExamTest } from "../types";

export const tests: Record<string, ExamTest> = { [ielts1.id]: ielts1 };
