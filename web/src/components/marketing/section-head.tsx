import { cn } from "@/components/ui";

export function SectionHead({ eyebrow, title, sub, className, center }: { eyebrow: string; title: string; sub?: string; className?: string; center?: boolean }) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="headline mt-4 text-display-md">{title}</h2>
      {sub && <p className="mt-5 text-lg leading-relaxed text-ink-2">{sub}</p>}
    </div>
  );
}
