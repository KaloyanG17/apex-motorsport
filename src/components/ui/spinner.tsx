import { cn } from "@/lib/utils";

const sizes = { xs: "size-3", sm: "size-4", md: "size-5", lg: "size-8" } as const;

/**
 * Indeterminate spinner: a hairline ring with a short signal arc.
 * Pass `label` to announce it (role="status"); omit when a parent already conveys busy state.
 */
export function Spinner({
  size = "md",
  label,
  className,
}: {
  size?: keyof typeof sizes;
  label?: string;
  className?: string;
}) {
  return (
    <span
      role={label ? "status" : undefined}
      aria-hidden={label ? undefined : true}
      className={cn("inline-flex items-center", className)}
    >
      <svg viewBox="0 0 24 24" fill="none" className={cn(sizes[size], "animate-spin [animation-duration:0.8s]")}>
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2.5" />
        <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
