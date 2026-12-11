"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AttemptSummary } from "@/lib/types";
import { localizePath } from "@/i18n/config";
import { fmtBand } from "@/lib/exam/band";
import { listAttempts } from "@/lib/exam/client";
import { useLocale, useStrings } from "@/lib/exam/strings";
import type { Skill } from "@/lib/exam/types";

type Row = AttemptSummary & { section?: string };

export function AttemptList({ rows, limit }: { rows: Row[]; limit?: number }) {
  const t = useStrings();
  const locale = useLocale();
  return (
    <ul className="overflow-hidden rounded-card bg-card shadow-[var(--shadow-hair)]">
      {rows.slice(0, limit).map((a, i) => (
        <li key={a.id} className={i ? "border-t border-line" : ""}>
          <Link href={localizePath(locale, `/results/?attempt=${a.id}`)} className="group flex items-center gap-4 px-5 py-3.5 transition-colors duration-150 hover:bg-paper">
            <span className="grid size-10 shrink-0 place-items-center rounded-field bg-paper-2 text-[15px] font-semibold tabular text-ink">{fmtBand(a.band)}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-ink">{a.section ? t.skills[a.section as Skill] : a.test_title}</p>
              <p className="truncate text-[12px] text-muted">
                {a.test_title}
                {a.submitted_at && ` · ${new Date(a.submitted_at).toLocaleDateString(locale === "my" ? "my-MM" : "en-GB", { day: "numeric", month: "short" })}`}
              </p>
            </div>
            {a.max > 0 && <span className="text-[13px] tabular text-ink-2">{a.raw}/{a.max}</span>}
            <svg viewBox="0 0 16 16" className="size-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 4 4 4-4 4" /></svg>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function History() {
  const t = useStrings();
  const locale = useLocale();
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    listAttempts().then(setRows, () => setRows([]));
  }, []);
  return (
    <div className="container-page max-w-3xl py-10 lg:py-14">
      <h1 className="headline text-display-sm">{t.nav.history}</h1>
      <div className="mt-8">
        {rows == null ? (
          <div className="h-48 animate-pulse rounded-card bg-paper-2" />
        ) : rows.length ? (
          <AttemptList rows={rows} />
        ) : (
          <div className="rounded-panel bg-card p-10 text-center shadow-[var(--shadow-hair)]">
            <p className="text-[16px] font-semibold text-ink">{t.dashboard.empty}</p>
            <p className="mt-1 text-[14px] text-ink-2">{t.dashboard.emptySub}</p>
            <Link href={localizePath(locale, "/tests/")} className="press mt-5 inline-flex h-10 items-center rounded-chip bg-ink px-5 text-[14px] font-medium text-paper">{t.dashboard.start}</Link>
          </div>
        )}
      </div>
    </div>
  );
}
