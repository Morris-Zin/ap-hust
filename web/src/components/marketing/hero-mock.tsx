import type { Dict } from "@/i18n";

/**
 * Product preview built entirely from HTML/CSS: no images, no JS.
 * An IELTS reading screen with a stack of result toasts that fans out on hover.
 */
export function HeroMock({ t }: { t: Dict["mock"] }) {
  const toasts = [
    { title: t.toast1Title, body: t.toast1Body, tone: "bg-accent" },
    { title: t.toast2Title, body: t.toast2Body, tone: "bg-success" },
    { title: t.toast3Title, body: t.toast3Body, tone: "bg-ink" },
  ];

  return (
    <div className="relative mx-auto w-full max-w-[1080px]">
      {/* Window */}
      <div className="overflow-hidden rounded-panel bg-card shadow-[var(--shadow-hair),var(--shadow-float)]">
        {/* Exam top bar */}
        <div className="flex h-12 items-center justify-between border-b border-line px-4 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex gap-1.5" aria-hidden>
              <span className="size-2.5 rounded-full bg-line-strong" />
              <span className="size-2.5 rounded-full bg-line-strong" />
              <span className="size-2.5 rounded-full bg-line-strong" />
            </span>
            <span className="hidden text-xs font-medium text-ink-2 sm:inline">IELTS Academic · {t.section}</span>
          </div>
          <div className="flex items-center gap-2 rounded-chip bg-paper-2 px-3 py-1 font-mono text-xs tabular-nums text-ink">
            <span className="relative flex size-1.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-accent opacity-60" />
              <span className="relative size-1.5 rounded-full bg-accent" />
            </span>
            {t.timer}
          </div>
        </div>

        <div className="grid md:grid-cols-[1.15fr_1fr]">
          {/* Passage */}
          <div className="hidden border-r border-line p-7 md:block" lang="en">
            <p className="eyebrow mb-3">Passage 2</p>
            <h3 className="mb-4 text-lg font-semibold tracking-tight">The quiet carbon sink</h3>
            <div className="space-y-3 text-[0.82rem] leading-relaxed text-ink-2">
              <p>
                Along tropical coastlines, mangrove forests occupy a narrow band between land and sea. For decades they were
                cleared for aquaculture and timber, valued far below the farmland that replaced them.
              </p>
              <p>
                Recent field surveys suggest that assessment was mistaken.{" "}
                <mark className="rounded-[3px] bg-accent-soft px-0.5 text-ink [box-decoration-break:clone]">
                  Per hectare, mangrove soils were found to hold several times more carbon than the soils of upland rainforests
                </mark>
                , largely because waterlogged sediment slows decomposition to a crawl.
              </p>
              <p className="opacity-60">
                The finding has reshaped conservation budgets across Southeast Asia, where restoration projects now compete for
                funding with…
              </p>
            </div>
          </div>

          {/* Question */}
          <div className="p-6 sm:p-7">
            <p className="eyebrow mb-3">{t.question}</p>
            <p className="mb-5 text-sm text-ink-2">{t.instruction}</p>
            <div className="rounded-card bg-paper p-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
              <p className="mb-4 flex gap-3 text-sm font-medium leading-relaxed" lang="en">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-[0.7rem] text-paper">14</span>
                Coastal mangroves store more carbon per hectare than tropical rainforests.
              </p>
              <div className="flex flex-wrap gap-2" lang="en">
                {t.tfng.map((o, i) => (
                  <span
                    key={o}
                    className={
                      i === 0
                        ? "inline-flex h-8 items-center gap-1.5 rounded-chip bg-ink px-3.5 text-xs font-medium text-paper"
                        : "inline-flex h-8 items-center rounded-chip bg-card px-3.5 text-xs font-medium text-ink-2 shadow-[inset_0_0_0_1px_var(--color-line-strong)]"
                    }
                  >
                    {i === 0 && (
                      <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M2.5 6.2 5 8.5l4.5-5" />
                      </svg>
                    )}
                    {o}
                  </span>
                ))}
              </div>
            </div>
            {/* Question navigator */}
            <div className="mt-6 flex flex-wrap gap-1.5" aria-hidden>
              {Array.from({ length: 13 }, (_, i) => (
                <span
                  key={i}
                  className={
                    "grid size-7 place-items-center rounded-[8px] font-mono text-[0.65rem] tabular-nums " +
                    (i < 5 ? "bg-ink text-paper" : i === 5 ? "bg-card text-ink shadow-[inset_0_0_0_1.5px_var(--color-ink)]" : "bg-paper-2 text-muted")
                  }
                >
                  {i + 9}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Toast stack: collapsed like a deck, fans out on hover/focus. */}
      <div
        tabIndex={0}
        aria-label="Recent results"
        className="toast-stack group/stack absolute -bottom-6 right-3 h-[72px] w-[min(320px,calc(100%-1.5rem))] outline-none sm:-bottom-8 sm:right-8"
      >
        {toasts.map((x, i) => (
          <div
            key={x.title}
            style={{ "--i": i, zIndex: toasts.length - i } as React.CSSProperties}
            className="toast absolute inset-x-0 bottom-0 flex h-[72px] items-center gap-3 rounded-card bg-card/95 px-4 shadow-[var(--shadow-hair),var(--shadow-float)] backdrop-blur"
          >
            <span className={`grid size-8 shrink-0 place-items-center rounded-full text-white ${x.tone}`} aria-hidden>
              <svg viewBox="0 0 12 12" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.5 6.2 5 8.5l4.5-5" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight">{x.title}</span>
              <span className="block truncate text-xs text-muted">{x.body}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
