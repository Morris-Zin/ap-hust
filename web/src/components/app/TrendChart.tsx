"use client";

import { useMemo, useRef, useState } from "react";
import { fmtBand } from "@/lib/exam/band";
import type { Skill } from "@/lib/exam/types";

export interface TrendPoint {
  i: number; // position on the shared x axis (attempt order)
  band: number;
  date: string;
  skill: Skill;
}

const COLOR: Record<Skill, string> = { listening: "var(--s1)", reading: "var(--s2)", writing: "var(--s3)", speaking: "var(--s4)" };

/** Band history per skill on one band axis, with a dashed target line and a hover layer. */
export function TrendChart({ points, target, labels, targetLabel }: { points: TrendPoint[]; target: number; labels: Record<Skill, string>; targetLabel: string }) {
  const W = 640;
  const H = 240;
  const pad = { l: 32, r: 16, t: 14, b: 26 };
  const n = Math.max(2, (points.at(-1)?.i ?? 0) + 1);
  const lo = Math.max(0, Math.min(4, ...points.map((p) => Math.floor(p.band))));
  const hi = 9;
  const x = (i: number) => pad.l + (i / (n - 1)) * (W - pad.l - pad.r);
  const y = (b: number) => pad.t + (1 - (b - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const series = useMemo(() => {
    const m = new Map<Skill, TrendPoint[]>();
    for (const p of points) m.set(p.skill, [...(m.get(p.skill) ?? []), p]);
    return [...m];
  }, [points]);
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<TrendPoint | null>(null);

  const onMove = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    let best: TrendPoint | null = null;
    let d = Infinity;
    for (const p of points) {
      const dd = Math.hypot(x(p.i) - px, (y(p.band) - py) * 0.6);
      if (dd < d) {
        d = dd;
        best = p;
      }
    }
    setHover(d < 60 ? best : null);
  };

  const ticks: number[] = [];
  for (let b = lo; b <= hi; b++) ticks.push(b);

  return (
    <div className="relative">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full touch-none" onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label="Band history">
        {ticks.map((b) => (
          <g key={b}>
            <line x1={pad.l} x2={W - pad.r} y1={y(b)} y2={y(b)} stroke="var(--color-line)" />
            <text x={pad.l - 10} y={y(b)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular">{b}</text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={y(target)} y2={y(target)} stroke="var(--color-ink-2)" strokeWidth={1.5} strokeDasharray="6 4" />
        <text x={W - pad.r} y={y(target) - 6} textAnchor="end" className="fill-ink-2 text-[11px] font-medium">{targetLabel} {fmtBand(target)}</text>
        {hover && <line x1={x(hover.i)} x2={x(hover.i)} y1={pad.t} y2={H - pad.b} stroke="var(--color-line-strong)" />}
        {series.map(([s, pts]) => (
          <g key={s}>
            {pts.length > 1 && (
              <polyline points={pts.map((p) => `${x(p.i)},${y(p.band)}`).join(" ")} fill="none" stroke={COLOR[s]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="trend-line" pathLength={1} />
            )}
            {pts.map((p) => (
              <circle key={p.i} cx={x(p.i)} cy={y(p.band)} r={hover === p ? 6 : 4} fill={COLOR[s]} stroke="var(--color-card)" strokeWidth={2} className="transition-[r] duration-150" />
            ))}
          </g>
        ))}
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] animate-pop rounded-field bg-ink px-3 py-2 text-[12px] text-paper shadow-[var(--shadow-float)]"
          style={{ left: `${(x(hover.i) / W) * 100}%`, top: `${(y(hover.band) / H) * 100}%` }}
        >
          <p className="font-medium">{labels[hover.skill]} · {fmtBand(hover.band)}</p>
          <p className="text-paper/60">{new Date(hover.date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2">
        {series.map(([s]) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: COLOR[s] }} />
            {labels[s]}
          </span>
        ))}
      </div>
    </div>
  );
}
