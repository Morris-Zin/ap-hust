/** Zero-JS accordion built on <details>, with height animation where supported. */
export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((x) => (
        <details key={x.q} name="faq" className="accordion group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-[1.02rem] font-medium tracking-tight transition-colors hover:text-accent-ink [&::-webkit-details-marker]:hidden">
            {x.q}
            <span className="relative grid size-7 shrink-0 place-items-center rounded-full bg-paper-2 transition-[background-color,transform] duration-200 ease-[var(--ease-out)] group-open:rotate-45 group-open:bg-ink group-open:text-paper" aria-hidden>
              <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M6 2v8M2 6h8" />
              </svg>
            </span>
          </summary>
          <p className="max-w-[62ch] pb-6 pr-12 text-[0.95rem] leading-relaxed text-ink-2">{x.a}</p>
        </details>
      ))}
    </div>
  );
}
