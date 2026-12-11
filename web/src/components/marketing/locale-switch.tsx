import Link from "next/link";
import { LOCALES, LOCALE_LABEL, localizePath, type Locale } from "@/i18n";
import { cn } from "@/components/ui";

/**
 * Segmented EN | မြန်မာ switch. Pure links to the prerendered twin page,
 * so it costs zero JS. `path` is the locale-free path of the current page.
 */
export function LocaleSwitch({ locale, path, label, className }: { locale: Locale; path: string; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cn("inline-flex h-9 items-center rounded-chip bg-paper-2 p-1 text-xs shadow-[inset_0_0_0_1px_var(--color-line)]", className)}>
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={localizePath(l, path)}
          hrefLang={l}
          lang={l}
          aria-current={l === locale ? "true" : undefined}
          className={cn(
            "grid h-7 min-w-9 place-items-center rounded-chip px-2.5 font-medium transition-[background-color,color,box-shadow] duration-150",
            l === locale ? "bg-card text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_var(--color-line)]" : "text-muted hover:text-ink",
          )}
        >
          {LOCALE_LABEL[l].short}
        </Link>
      ))}
    </nav>
  );
}
