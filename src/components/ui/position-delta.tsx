import { cn } from "@/lib/utils";

/**
 * Places gained/lost. `delta` > 0 = gained (e.g. grid 8 → finish 5 is +3).
 * null renders an em dash (unknown), 0 renders a neutral bar.
 */
export function PositionDelta({
  delta,
  className,
  showZero = true,
}: {
  delta: number | null | undefined;
  className?: string;
  showZero?: boolean;
}) {
  if (delta == null) {
    return (
      <span role="img" className={cn("type-data text-ink-3", className)} aria-label="No position change data">
        —
      </span>
    );
  }
  if (delta === 0) {
    if (!showZero) return null;
    return (
      <span role="img" className={cn("type-data inline-flex items-center gap-1 text-ink-3", className)} aria-label="No change">
        <svg aria-hidden viewBox="0 0 8 8" className="size-2">
          <rect x="1" y="3.25" width="6" height="1.5" fill="currentColor" />
        </svg>
        0
      </span>
    );
  }
  const up = delta > 0;
  const n = Math.abs(delta);
  return (
    <span
      role="img"
      className={cn("type-data inline-flex items-center gap-1", up ? "text-ok" : "text-danger", className)}
      aria-label={`${up ? "Gained" : "Lost"} ${n} ${n === 1 ? "position" : "positions"}`}
    >
      <svg aria-hidden viewBox="0 0 8 8" className="size-2">
        <path d={up ? "M4 1 7.5 6.5h-7z" : "M4 7 .5 1.5h7z"} fill="currentColor" />
      </svg>
      {n}
    </span>
  );
}
