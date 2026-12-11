import Link from "next/link";
import { cn } from "./cn";

/** Wordmark: a ticked answer bubble + "AP Hust". */
export function Logo({ className, inverted, href = "/" }: { className?: string; inverted?: boolean; href?: string }) {
  return (
    <Link href={href} aria-label="AP Hust home" className={cn("inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap", className)}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="9" className={inverted ? "fill-paper" : "fill-ink"} />
        <circle cx="16" cy="16" r="8.5" className="fill-accent" />
        <path
          d="M12 16.2l2.8 2.8L20.2 13.4"
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-white"
        />
      </svg>
      <span className={cn("text-[1.15rem] font-semibold tracking-tight", inverted ? "text-paper" : "text-ink")}>
        AP Hust
      </span>
    </Link>
  );
}
