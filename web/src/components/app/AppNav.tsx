"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { LOCALES, LOCALE_LABEL, localizePath, stripLocale, type Locale } from "@/i18n/config";
import type { Strings } from "@/lib/exam/strings";

const ITEMS = [
  { href: "/dashboard/", key: "dashboard", icon: "M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z" },
  { href: "/tests/", key: "tests", icon: "M9 4h6M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm1 8h6m-6 4h6m-6 4h3" },
  { href: "/practice/", key: "practice", icon: "M12 2v4m0 12v4M4.9 4.9l2.8 2.8m8.6 8.6 2.8 2.8M2 12h4m12 0h4M4.9 19.1l2.8-2.8m8.6-8.6 2.8-2.8" },
  { href: "/results/", key: "history", icon: "M3 3v18h18M7 15l4-4 3 3 5-6" },
] as const;

export function AppNav({ locale, labels, className, mobile }: { locale: Locale; labels: Strings["nav"]; className?: string; mobile?: boolean }) {
  const path = stripLocale(usePathname() ?? "/");
  return (
    <nav className={className} aria-label="App">
      {ITEMS.map((it) => {
        const active = path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={localizePath(locale, it.href)}
            aria-current={active ? "page" : undefined}
            className={
              mobile
                ? `press flex flex-col items-center gap-1 rounded-field py-1.5 text-[11px] font-medium ${active ? "text-ink" : "text-muted"}`
                : `press flex h-10 items-center gap-3 rounded-field px-3 text-[14px] font-medium ${active ? "bg-card text-ink shadow-[var(--shadow-hair)]" : "text-ink-2 hover:bg-paper-2 hover:text-ink"}`
            }
          >
            <svg viewBox="0 0 24 24" className={mobile ? "size-5" : "size-[18px]"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={it.icon} />
            </svg>
            {labels[it.key]}
          </Link>
        );
      })}
    </nav>
  );
}

/** EN | မြန်မာ switch that keeps the query string (e.g. ?attempt=). Imports only i18n config, never the dictionaries. */
export function AppLocaleSwitch({ locale, label }: { locale: Locale; label: string }) {
  const path = stripLocale(usePathname() ?? "/");
  const search = useSyncExternalStore(noop, () => location.search, () => "");
  return (
    <nav aria-label={label} className="inline-flex h-9 items-center rounded-chip bg-paper-2 p-1 text-xs shadow-[inset_0_0_0_1px_var(--color-line)]">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={localizePath(l, path) + search}
          hrefLang={l}
          lang={l}
          aria-current={l === locale ? "true" : undefined}
          className={`grid h-7 min-w-9 place-items-center rounded-chip px-2.5 font-medium transition-[background-color,color,box-shadow] duration-150 ${
            l === locale ? "bg-card text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_var(--color-line)]" : "text-muted hover:text-ink"
          }`}
        >
          {LOCALE_LABEL[l].short}
        </Link>
      ))}
    </nav>
  );
}

const noop = () => () => {};
