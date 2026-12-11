// Dependency-free SVG line chart. Renders on the server or client; no JS needed to view.
export interface ChartData {
  title: string;
  unit?: string;
  x: string[];
  series: { name: string; values: number[] }[];
  note?: string;
  yMax?: number;
  yMin?: number;
  yStep?: number;
}

const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)"];

export function LineChart({ data, height = 260, compact = false }: { data: ChartData; height?: number; compact?: boolean }) {
  const W = 560;
  const H = height;
  const pad = { l: 36, r: compact ? 16 : 92, t: 16, b: 28 };
  const all = data.series.flatMap((s) => s.values);
  const step = data.yStep ?? niceStep(Math.max(...all));
  const yMin = data.yMin ?? 0;
  const yMax = data.yMax ?? Math.ceil(Math.max(...all) / step) * step;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, data.x.length - 1);
  const y = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - pad.t - pad.b);
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step) ticks.push(+v.toFixed(2));

  // Nudge end labels apart so they never collide.
  const ends = data.series
    .map((s, i) => ({ i, name: s.name, v: s.values.at(-1)!, y: y(s.values.at(-1)!) }))
    .sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 14) ends[k].y = ends[k - 1].y + 14;

  return (
    <figure className="viz m-0">
      <figcaption className="mb-2 text-[13px] font-medium text-ink">{data.title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={data.title}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
            <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular">
              {t}
            </text>
          </g>
        ))}
        {data.x.map((l, i) => (
          <text key={l} x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted text-[11px] tabular">
            {l}
          </text>
        ))}
        {data.series.map((s, si) => (
          <g key={s.name}>
            <polyline
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke={SERIES[si % 4]}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={SERIES[si % 4]} stroke="var(--color-card)" strokeWidth={2}>
                <title>{`${s.name}, ${data.x[i]}: ${v}${data.unit ?? ""}`}</title>
              </circle>
            ))}
          </g>
        ))}
        {!compact &&
          ends.map((e) => (
            <text key={e.name} x={W - pad.r + 10} y={e.y} dy="0.32em" className="fill-ink-2 text-[11px]">
              {e.name}
            </text>
          ))}
      </svg>
      {data.series.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2">
          {data.series.map((s, i) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: SERIES[i % 4] }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      {data.note && <p className="mt-1 text-[11px] text-muted">{data.note}</p>}
    </figure>
  );
}

function niceStep(max: number) {
  const raw = max / 5;
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? p * 10;
}
