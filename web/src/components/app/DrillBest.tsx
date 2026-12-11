"use client";

import { useEffect, useState } from "react";

/** Shows the learner's best score on a drill card (from localStorage). */
export function DrillBest({ id, total }: { id: string; total: number }) {
  const [best, setBest] = useState<number | null>(null);
  useEffect(() => {
    const v = localStorage.getItem(`aph.drill.${id}`);
    if (v) setBest(Number(v));
  }, [id]);
  if (best == null) return null;
  const full = best === total;
  return (
    <span className={`animate-pop inline-flex h-5 items-center rounded-chip px-2 text-[11px] font-medium ${full ? "bg-success-soft text-success" : "bg-paper-2 text-ink-2"}`}>
      {best}/{total}
    </span>
  );
}
