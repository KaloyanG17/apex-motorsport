import { forwardRef, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shared field chrome — reuse for custom controls (MultiSelect uses the same look). */
export const fieldClass =
  "w-full rounded-[14px] border-2 border-line-strong bg-surface-1 px-3.5 text-[15px] font-medium text-ink-1 transition-[box-shadow,background-color] duration-[var(--dur-2)] ease-apex focus-visible:shadow-[-3px_3px_0_0_var(--color-line-strong)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldClass, "h-10", className)} {...props} />
));
Input.displayName = "Input";

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[13px] font-extrabold text-ink-1", className)} {...props} />;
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
