import { fmtBand } from "@/lib/exam/band";

/** 270° gauge from band 0 to 9. Pure SVG; the arc draws in with CSS. */
export function BandDial({ band, label, size = 168 }: { band: number | null; label: string; size?: number }) {
  const r = 70;
  const c = 2 * Math.PI * r;
  const arc = c * 0.75;
  const pct = band == null ? 0 : Math.min(1, band / 9);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 160 160" className="size-full -rotate-[225deg]" aria-hidden>
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--color-paper-2)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${arc} ${c}`} />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${arc * pct} ${c}`}
          className="dial-arc"
          style={{ ["--len" as string]: `${arc * pct}` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        <span className="mt-0.5 text-[52px] font-semibold leading-none tracking-[-0.04em] text-ink tabular">{fmtBand(band)}</span>
      </div>
    </div>
  );
}
