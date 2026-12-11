"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Markdown } from "./Markdown";
import { useStrings } from "@/lib/exam/strings";

/** Passage with select-to-highlight. Rendered once per part and kept mounted,
 *  so highlights survive switching parts (DOM is only mutated by the user). */
export const Passage = memo(function Passage({ src }: { src: string }) {
  const t = useStrings();
  const root = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onUp = () => {
      const sel = getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return setPos(null);
      const r = sel.getRangeAt(0);
      const para = (r.commonAncestorContainer.nodeType === 1 ? (r.commonAncestorContainer as Element) : r.commonAncestorContainer.parentElement)?.closest("p,li,h2,h3");
      if (!para || !el.contains(para)) return setPos(null);
      const rect = r.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      setPos({ x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + el.scrollTop });
    };
    const onClick = (e: MouseEvent) => {
      const m = (e.target as Element).closest("mark.hl");
      if (m && !getSelection()?.toString()) {
        m.replaceWith(...Array.from(m.childNodes));
        m.parentNode?.normalize();
      }
    };
    el.addEventListener("mouseup", onUp);
    el.addEventListener("click", onClick);
    return () => {
      el.removeEventListener("mouseup", onUp);
      el.removeEventListener("click", onClick);
    };
  }, []);

  const highlight = () => {
    const sel = getSelection();
    if (sel?.rangeCount) {
      const r = sel.getRangeAt(0);
      const mark = document.createElement("mark");
      mark.className = "hl";
      mark.title = t.exam.removeHighlight;
      mark.appendChild(r.extractContents());
      r.insertNode(mark);
      sel.removeAllRanges();
    }
    setPos(null);
  };

  return (
    <div ref={root} className="relative">
      <Markdown src={src} className="passage pl-7 text-[16px] leading-[1.75] text-ink-2 [&_strong]:text-ink" />
      {pos && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={highlight}
          style={{ left: pos.x, top: pos.y }}
          className="press absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] animate-pop rounded-lg bg-ink px-2.5 py-1.5 text-[12px] font-medium text-paper shadow-[var(--shadow-float)]"
        >
          {t.exam.highlight}
        </button>
      )}
    </div>
  );
});
