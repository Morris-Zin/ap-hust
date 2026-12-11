import { en, type Dict } from "./dictionaries/en";
import { my } from "./dictionaries/my";
import type { Locale } from "./config";

export * from "./config";
export type { Dict };

const DICTS: Record<Locale, Dict> = { en, my };

/** Dictionaries are plain objects bundled at build time: zero runtime cost. */
export function getDict(locale: Locale): Dict {
  return DICTS[locale];
}

/** Tiny interpolation: fmt("Save {n}%", { n: 33 }). */
export function fmt(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
