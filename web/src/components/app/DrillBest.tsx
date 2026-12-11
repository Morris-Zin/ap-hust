"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** Shows the learner's best score on a drill card (from localStorage). */
export function DrillBest({ id, total }: { id: string; total: number }) {
  const raw = useSyncExternalStore(noop, () => localStorage.getItem(`aph.drill.${id}`), () => null);
  const best = raw == null ? null : Number(raw);
  if (best == null) return null;
  const full = best === total;
  return (
    <span className={`animate-pop inline-flex h-5 items-center rounded-chip px-2 text-[11px] font-medium ${full ? "bg-success-soft text-success" : "bg-paper-2 text-ink-2"}`}>
      {best}/{total}
    </span>
  );
}
