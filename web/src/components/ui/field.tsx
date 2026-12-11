import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

export const inputClass =
  "h-12 w-full rounded-field bg-card px-4 text-[0.95rem] text-ink placeholder:text-muted shadow-[inset_0_0_0_1px_var(--color-line-strong)] transition-shadow outline-none hover:shadow-[inset_0_0_0_1px_var(--color-ink-2)] focus:shadow-[inset_0_0_0_2px_var(--color-ink)] aria-invalid:shadow-[inset_0_0_0_2px_var(--color-danger)]";

export function Field({
  label,
  hint,
  error,
  trailing,
  className,
  id,
  ...props
}: ComponentProps<"input"> & { label: string; hint?: ReactNode; error?: string; trailing?: ReactNode }) {
  const fieldId = id ?? props.name;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between">
        <label htmlFor={fieldId} className="text-sm font-medium text-ink">
          {label}
        </label>
        {trailing}
      </div>
      <input
        id={fieldId}
        className={inputClass}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${fieldId}-msg` : undefined}
        {...props}
      />
      {(error || hint) && (
        <p id={`${fieldId}-msg`} className={cn("text-xs", error ? "text-danger" : "text-muted")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
