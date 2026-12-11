// Minimal markdown for passages: headings, paragraphs, [A] paragraph labels,
// lists, **bold**, *italic* and ```chart {json}``` blocks. No dependency.
import { Fragment, type ReactNode } from "react";
import { type ChartData, LineChart } from "./LineChart";

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((t, i) =>
    t.startsWith("**") ? <strong key={i} className="font-semibold">{t.slice(2, -2)}</strong>
    : t.startsWith("*") && t.length > 2 ? <em key={i}>{t.slice(1, -1)}</em>
    : <Fragment key={i}>{t}</Fragment>,
  );
}

export function Markdown({ src, className = "" }: { src: string; className?: string }) {
  const blocks: ReactNode[] = [];
  const chunks = src.split(/```chart\n([\s\S]*?)```/g);
  chunks.forEach((chunk, ci) => {
    if (ci % 2 === 1) {
      try {
        blocks.push(<div key={`c${ci}`} className="my-5 rounded-xl bg-card p-4 shadow-[var(--shadow-hair)]"><LineChart data={JSON.parse(chunk) as ChartData} /></div>);
      } catch {}
      return;
    }
    chunk.split(/\n\s*\n/).forEach((b, bi) => {
      const k = `${ci}-${bi}`;
      const t = b.trim();
      if (!t) return;
      if (t.startsWith("## ")) blocks.push(<h3 key={k} className="mt-2 mb-3 text-[17px] font-semibold tracking-tight text-ink">{inline(t.slice(3))}</h3>);
      else if (t.startsWith("# ")) blocks.push(<h2 key={k} className="mb-4 text-[22px] font-semibold tracking-tight text-ink">{inline(t.slice(2))}</h2>);
      else if (/^- /m.test(t) && t.split("\n").every((l) => l.startsWith("- ")))
        blocks.push(
          <ul key={k} className="mb-4 list-disc space-y-1 pl-5">
            {t.split("\n").map((l, i) => <li key={i}>{inline(l.slice(2))}</li>)}
          </ul>,
        );
      else {
        const m = t.match(/^\[([A-Z])\]\s+/);
        blocks.push(
          <p key={k} className="relative mb-4" data-para={m?.[1]}>
            {m && <span className="absolute -left-7 top-0 font-semibold text-ink">{m[1]}</span>}
            {inline(m ? t.slice(m[0].length) : t)}
          </p>,
        );
      }
    });
  });
  return <div className={className}>{blocks}</div>;
}
