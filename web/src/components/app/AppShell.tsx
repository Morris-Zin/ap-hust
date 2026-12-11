import Link from "next/link";
import type { ReactNode } from "react";
import { getDict, type Locale } from "@/i18n";
import { Logo } from "@/components/ui";
import { localizePath } from "@/i18n/config";
import { StringsProvider } from "@/lib/exam/strings";
import { AppNav, AppLocaleSwitch } from "./AppNav";

/** Signed-in app frame: sidebar on desktop, tab bar on mobile. Server-rendered. */
export function AppShell({ locale, children }: { locale: Locale; children: ReactNode }) {
  const d = getDict(locale);
  const t = d.app;
  return (
    <StringsProvider t={t} locale={locale}>
      <div className="flex min-h-dvh flex-1 bg-paper">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line px-4 py-5 lg:flex">
          <Logo href={localizePath(locale, "/")} className="px-2" />
          <AppNav locale={locale} labels={t.nav} className="mt-8 flex flex-col gap-0.5" />
          <div className="mt-auto space-y-3">
            <Link href={localizePath(locale, "/pricing/")} className="press group block rounded-card bg-ink p-4 text-paper">
              <p className="text-[13px] text-paper/60">{t.nav.free}</p>
              <p className="mt-1 text-[15px] font-medium leading-snug">{t.nav.upgradeLine}</p>
              <p className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent">
                {t.nav.upgrade}
                <svg viewBox="0 0 16 16" className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
              </p>
            </Link>
            <AppLocaleSwitch locale={locale} label={d.nav.language} />
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/85 px-4 backdrop-blur-md lg:hidden">
            <Logo href={localizePath(locale, "/")} />
            <AppLocaleSwitch locale={locale} label={d.nav.language} />
          </header>
          <main className="flex-1 pb-24 lg:pb-0">{children}</main>
          <AppNav
            locale={locale}
            labels={t.nav}
            mobile
            className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-card/90 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-1.5 backdrop-blur-md lg:hidden"
          />
        </div>
      </div>
    </StringsProvider>
  );
}
