import { cn } from "@/lib/utils";

/**
 * Hairline rule. `decorative` (default) hides it from assistive tech; set false for a semantic separator.
 * `label` renders a broadcast-style labelled rule: ── LABEL ─────────
 */
export function Separator({
  orientation = "horizontal",
  decorative = true,
  strong = false,
  label,
  className,
}: {
  orientation?: "horizontal" | "vertical";
  decorative?: boolean;
  strong?: boolean;
  label?: string;
  className?: string;
}) {
  const tone = strong ? "bg-line-strong" : "bg-line";
  if (label && orientation === "horizontal") {
    return (
      <div
        role={decorative ? "none" : "separator"}
        aria-label={decorative ? undefined : label}
        className={cn("flex items-center gap-3", className)}
      >
        <span className={cn("h-px w-4", tone)} />
        <span className="type-eyebrow shrink-0">{label}</span>
        <span className={cn("h-px flex-1", tone)} />
      </div>
    );
  }
  return (
    <div
      role={decorative ? "none" : "separator"}
      aria-orientation={decorative ? undefined : orientation}
      className={cn(orientation === "horizontal" ? "h-px w-full" : "w-px self-stretch", tone, className)}
    />
  );
}
