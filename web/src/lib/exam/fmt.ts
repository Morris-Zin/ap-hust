/** "{n} of {m}" interpolation. Kept separate from "@/i18n" so client bundles never pull in the dictionaries. */
export const fmt = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
