import type { ReactNode } from "react";
import { cn } from "./cn";

type Tone = "neutral" | "accent" | "ink" | "success" | "ielts" | "sat" | "hsk";

const tones: Record<Tone, string> = {
  neutral: "bg-paper-2 text-ink-2 shadow-[inset_0_0_0_1px_var(--color-line)]",
  accent: "bg-accent-soft text-accent-ink",
  ink: "bg-ink text-paper",
  success: "bg-success-soft text-success",
  ielts: "bg-[color-mix(in_oklab,var(--color-ielts)_14%,white)] text-[color-mix(in_oklab,var(--color-ielts)_80%,black)]",
  sat: "bg-[color-mix(in_oklab,var(--color-sat)_12%,white)] text-sat",
  hsk: "bg-[color-mix(in_oklab,var(--color-hsk)_14%,white)] text-hsk",
};

export function Badge({
  tone = "neutral",
  dot,
  className,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-chip px-3 text-xs font-medium tracking-tight",
        tones[tone],
        className,
      )}
    >
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
