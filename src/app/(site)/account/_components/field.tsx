import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-11 w-full rounded-[14px] border-2 border-line-strong bg-surface-1 px-3.5 text-[15px] font-medium text-ink-1 placeholder:text-ink-3 transition-[box-shadow] duration-150 ease-apex focus:shadow-[-3px_3px_0_0_var(--color-line-strong)] focus:outline-none aria-[invalid=true]:border-danger";

export function Field({
  label,
  error,
  hint,
  id,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; id: string; error?: string; hint?: string }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="font-display text-lg uppercase text-ink-1">
        {label}
      </label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={inputClass} {...props} />
      {error ? (
        <p id={`${id}-error`} className="text-xs text-warn">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="border-l-2 border-warn bg-warn/5 px-3 py-2 text-sm text-ink-1">
      {message}
    </p>
  );
}
