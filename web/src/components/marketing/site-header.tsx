import Link from "next/link";
import { LinkButton, Logo } from "@/components/ui";
import { getDict, localizePath, type Locale } from "@/i18n";
import { LocaleSwitch } from "./locale-switch";

export function SiteHeader({ locale, path }: { locale: Locale; path: string }) {
  const t = getDict(locale).nav;
  const L = (p: string) => localizePath(locale, p);
  const home = L("/");
  const nav = [
    { href: `${home}#exams`, label: t.exams },
    { href: `${home}#features`, label: t.features },
    { href: L("/pricing/"), label: t.pricing },
    { href: `${home}#faq`, label: t.faq },
  ];

  return (
    <header className="sticky top-0 z-50 border-b bg-paper/75 backdrop-blur-xl header-scroll">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo href={home} />
        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-chip px-3.5 py-2 text-sm text-ink-2 transition-colors duration-150 hover:bg-paper-2 hover:text-ink"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <LocaleSwitch locale={locale} path={path} label={t.language} />
          </div>
          <Link href={L("/login/")} className="hidden px-3 text-sm font-medium text-ink-2 transition-colors hover:text-ink md:inline">
            {t.login}
          </Link>
          <LinkButton href={L("/signup/")} variant="ink" size="sm">
            {t.startFree}
          </LinkButton>
          {/* Zero-JS mobile menu */}
          <details className="group relative lg:hidden">
            <summary
              aria-label={t.menu}
              className="grid size-9 cursor-pointer list-none place-items-center rounded-chip shadow-[inset_0_0_0_1px_var(--color-line-strong)] transition-transform duration-150 active:scale-95 [&::-webkit-details-marker]:hidden"
            >
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <path d="M3 7h14M3 13h14" className="group-open:hidden" />
                <path d="M5 5l10 10M15 5L5 15" className="hidden group-open:block" />
              </svg>
            </summary>
            <div className="menu-pop absolute right-0 top-12 w-60 origin-top-right rounded-card bg-card p-2 shadow-[var(--shadow-hair),var(--shadow-float)]">
              {[...nav, { href: L("/login/"), label: t.login }].map((n) => (
                <Link key={n.href} href={n.href} className="block rounded-field px-3 py-2.5 text-sm text-ink-2 hover:bg-paper-2 hover:text-ink">
                  {n.label}
                </Link>
              ))}
              <div className="mt-1 border-t border-line px-1 pt-2 sm:hidden">
                <LocaleSwitch locale={locale} path={path} label={t.language} />
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
