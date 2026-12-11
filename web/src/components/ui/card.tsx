import type { ComponentProps } from "react";
import { cn } from "./cn";

type Tone = "card" | "paper" | "ink";

const tones: Record<Tone, string> = {
  card: "bg-card shadow-[var(--shadow-hair),var(--shadow-lift)]",
  paper: "bg-paper-2 shadow-[var(--shadow-hair)]",
  ink: "bg-ink text-paper",
};

export function Card({ tone = "card", className, ...props }: ComponentProps<"div"> & { tone?: Tone }) {
  return <div className={cn("rounded-card", tones[tone], className)} {...props} />;
}
