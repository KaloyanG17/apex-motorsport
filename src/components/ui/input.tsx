import { forwardRef, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shared field chrome — reuse for custom controls (MultiSelect uses the same look). */
export const fieldClass =
  "w-full rounded-sm border border-line-strong bg-surface-2 px-3 text-sm text-ink-1 transition-[border-color,background-color] duration-[var(--dur-1)] ease-apex hover:border-ink-4 focus-visible:border-ink-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldClass, "h-10", className)} {...props} />
));
Input.displayName = "Input";

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2", className)} {...props} />;
}

/** Label + control + hint/error with correct aria wiring via ids you provide. */
export function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  /** The control; give it id={id} and aria-describedby={`${id}-desc`} */
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {(error || hint) && (
        <p id={`${id}-desc`} className={cn("mt-1.5 text-xs", error ? "text-danger" : "text-ink-3")} role={error ? "alert" : undefined}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
