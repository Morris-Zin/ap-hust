import Link from "next/link";
import { Logo } from "@/components/ui";
import { getDict, localizePath, type Locale } from "@/i18n";
import { LocaleSwitch } from "./locale-switch";

export function SiteFooter({ locale, path }: { locale: Locale; path: string }) {
  const d = getDict(locale);
  const t = d.footer;
  const L = (p: string) => localizePath(locale, p);
  const home = L("/");
  const cols = [
    { title: t.exams, links: [["IELTS", `${home}#exams`], ["Digital SAT", `${home}#exams`], ["HSK 1–6", `${home}#exams`]] },
    { title: t.product, links: [[d.nav.features, `${home}#features`], [d.nav.pricing, L("/pricing/")], [d.nav.login, L("/login/")], [t.signup, L("/signup/")]] },
    { title: t.company, links: [[t.about, "#"], [t.contact, "#"], [t.terms, "#"], [t.privacy, "#"]] },
  ];

  return (
    <footer className="bg-ink text-paper">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div className="flex flex-col items-start gap-5">
          <Logo href={home} inverted />
          <p className="max-w-xs text-sm leading-relaxed text-paper/55">{t.tagline}</p>
          <LocaleSwitch locale={locale} path={path} label={d.nav.language} className="!bg-ink-soft !shadow-none [&_a[aria-current]]:!bg-paper [&_a[aria-current]]:!text-ink" />
        </div>
        {cols.map((c) => (
          <div key={c.title} className="flex flex-col gap-3">
            <p className="eyebrow !text-paper/40">{c.title}</p>
            {c.links.map(([label, href]) => (
              <Link key={label} href={href} className="w-fit text-sm text-paper/75 transition-colors duration-150 hover:text-paper">
                {label}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="container-page flex flex-col justify-between gap-2 border-t border-paper/10 py-6 text-xs text-paper/40 sm:flex-row">
        <p>© {new Date().getFullYear()} AP Hust</p>
        <p>{t.disclaimer}</p>
      </div>
    </footer>
  );
}
