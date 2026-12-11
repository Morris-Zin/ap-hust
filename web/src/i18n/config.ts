// i18n for a static-export site: English lives at /, Burmese at /my/.
// Every page is prerendered per locale, so switching language is a plain
// link (no runtime library, no middleware, no client JS).

export const LOCALES = ["en", "my"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_LABEL: Record<Locale, { short: string; native: string }> = {
  en: { short: "EN", native: "English" },
  my: { short: "မြန်မာ", native: "မြန်မာဘာသာ" },
};

/** "/pricing/" -> "/my/pricing/" for Burmese, unchanged for English. */
export function localizePath(locale: Locale, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (locale === DEFAULT_LOCALE) return clean;
  return clean === "/" ? `/${locale}/` : `/${locale}${clean}`;
}

/** Strip any locale prefix: "/my/pricing/" -> "/pricing/". */
export function stripLocale(path: string): string {
  for (const l of LOCALES) {
    if (l === DEFAULT_LOCALE) continue;
    if (path === `/${l}` || path === `/${l}/`) return "/";
    if (path.startsWith(`/${l}/`)) return path.slice(l.length + 1);
  }
  return path;
}

/** Locale of a pathname, for client components that only know the URL. */
export function localeFromPath(path: string): Locale {
  for (const l of LOCALES) if (path === `/${l}` || path.startsWith(`/${l}/`)) return l;
  return DEFAULT_LOCALE;
}
