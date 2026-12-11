// Instant, transparent heuristics for writing/speaking used in demo mode only.
// The core replaces these with examiner-grade AI feedback.
import type { Feedback } from "@/lib/types";

const LINKERS = /\b(however|moreover|furthermore|therefore|in addition|on the other hand|consequently|whereas|although|for example|for instance|in contrast|overall|in conclusion|similarly|nevertheless|as a result)\b/gi;

export const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const half = (n: number) => Math.round(n * 2) / 2;

export function estimateWriting(text: string, minWords: number, task: 1 | 2): Feedback {
  const words = countWords(text);
  const tokens = text.toLowerCase().match(/[a-z']+/g) ?? [];
  const sample = tokens.slice(0, 250);
  const ttr = sample.length ? new Set(sample).size / sample.length : 0;
  const longWords = tokens.filter((w) => w.length >= 8).length / Math.max(1, tokens.length);
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim()).length;
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 3);
  const avgLen = sentences.length ? words / sentences.length : 0;
  const linkers = (text.match(LINKERS) ?? []).length;
  const complex = (text.match(/\b(which|who|whose|although|because|while|if|unless|whereas)\b/gi) ?? []).length;

  const lengthRatio = words / minWords;
  const ta = clamp(4 + Math.min(lengthRatio, 1.2) * 2.5 + (paragraphs >= (task === 1 ? 3 : 4) ? 0.5 : 0), 3, 7.5);
  const cc = clamp(4 + Math.min(paragraphs, 5) * 0.4 + Math.min(linkers, 8) * 0.2, 3, 7.5);
  const lr = clamp(3.5 + ttr * 4 + longWords * 6, 3, 7.5);
  const gra = clamp(4 + Math.min(complex, 10) * 0.2 + (avgLen >= 12 && avgLen <= 28 ? 1 : 0), 3, 7.5);
  const criteria = [
    {
      name: task === 1 ? "Task Achievement" : "Task Response",
      band: half(words < 20 ? 1 : ta),
      comment:
        lengthRatio < 1
          ? `About ${words} words. Below the ${minWords}-word minimum, which caps this criterion.`
          : task === 1
            ? "Length is on target. Make sure your overview names the main trends and the biggest contrast."
            : "Length is on target. Make sure both views are discussed and your own position is clear throughout.",
    },
    {
      name: "Coherence and Cohesion",
      band: half(words < 20 ? 1 : cc),
      comment: `${paragraphs} paragraph${paragraphs === 1 ? "" : "s"} and ${linkers} linking phrase${linkers === 1 ? "" : "s"}. ${paragraphs < 4 ? "Use clearer paragraphing, one main idea per paragraph." : "Paragraphing is clear."}`,
    },
    {
      name: "Lexical Resource",
      band: half(words < 20 ? 1 : lr),
      comment: `Vocabulary variety ${Math.round(ttr * 100)}%. ${ttr < 0.55 ? "Avoid repeating the same words; paraphrase key terms." : "Good range; check collocations are natural."}`,
    },
    {
      name: "Grammatical Range and Accuracy",
      band: half(words < 20 ? 1 : gra),
      comment: `Average sentence ${Math.round(avgLen)} words with ${complex} complex structures. ${complex < 4 ? "Add more subordinate clauses and conditionals." : "Good mix of structures."}`,
    },
  ];
  const band = half(criteria.reduce((a, c) => a + c.band, 0) / 4);
  return {
    band,
    criteria,
    summary: "Instant estimate from length, structure and vocabulary signals. Full examiner-style feedback arrives when AI marking is connected.",
  };
}

export function estimateSpeaking(transcripts: string[], seconds: number): Feedback | null {
  const text = transcripts.join(" ");
  const words = countWords(text);
  if (words < 15 || seconds < 10) return null;
  const wpm = (words / seconds) * 60;
  const tokens = text.toLowerCase().match(/[a-z']+/g) ?? [];
  const ttr = new Set(tokens).size / Math.max(1, tokens.length);
  const fluency = clamp(3 + Math.min(wpm, 150) / 30, 3, 7.5);
  const lex = clamp(3.5 + ttr * 5, 3, 7.5);
  const criteria = [
    { name: "Fluency and Coherence", band: half(fluency), comment: `About ${Math.round(wpm)} words per minute. ${wpm < 90 ? "Try to keep talking with fewer long pauses." : "A natural pace."}` },
    { name: "Lexical Resource", band: half(lex), comment: `Vocabulary variety ${Math.round(ttr * 100)}%.` },
    { name: "Grammatical Range and Accuracy", band: half((fluency + lex) / 2), comment: "Estimated from your transcript." },
    { name: "Pronunciation", band: half((fluency + lex) / 2), comment: "Needs AI audio analysis for a real score. This is a placeholder." },
  ];
  return {
    band: half(criteria.reduce((a, c) => a + c.band, 0) / 4),
    criteria,
    summary: "Instant estimate from your speech transcript. Examiner-style feedback arrives when AI marking is connected.",
  };
}
