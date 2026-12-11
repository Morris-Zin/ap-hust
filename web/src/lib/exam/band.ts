// IELTS raw-score → band conversion (Academic). Tables follow the published
// approximate conversions; the core is the source of truth once connected.
const LISTENING: [number, number][] = [
  [39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5],
  [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1],
];
const READING: [number, number][] = [
  [39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5],
  [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1],
];

export function rawToBand(section: string, raw: number, max = 40): number {
  const scaled = max === 40 ? raw : Math.round((raw / Math.max(1, max)) * 40);
  const table = section === "listening" ? LISTENING : READING;
  for (const [min, band] of table) if (scaled >= min) return band;
  return 0;
}

/** Overall band: mean of the four skills, rounded to the nearest half (x.25 → x.5, x.75 → x+1). */
export function overallBand(bands: number[]): number {
  if (!bands.length) return 0;
  const mean = bands.reduce((a, b) => a + b, 0) / bands.length;
  return Math.floor(mean * 2 + 0.5) / 2;
}

export const fmtBand = (b: number | null | undefined) => (b == null ? "–" : b.toFixed(1));

/** Correct answers still needed (out of 40) to reach the next band, or null at the top. */
export function nextBand(section: string, raw: number, max = 40): { band: number; need: number } | null {
  const now = rawToBand(section, raw, max);
  for (let r = raw + 1; r <= max; r++) {
    const b = rawToBand(section, r, max);
    if (b > now) return { band: b, need: r - raw };
  }
  return null;
}
