/**
 * Puffy cartoon cloud shapes (original SVG). Used as section dividers between the
 * night-sky bands and the paper page, and as floating decoration.
 */
import { cn } from "@/lib/utils";

const INK = "#101421";

/** A single puffy cloud with an outline and a soft blue underside. */
export function Cloud({ className, tone = "#ffffff" }: { className?: string; tone?: string }) {
  return (
    <svg viewBox="0 0 160 90" className={cn("pointer-events-none select-none", className)} aria-hidden focusable="false">
      <path
        d="M30 78 Q6 78 8 60 Q10 44 28 46 Q26 22 50 20 Q64 4 86 14 Q104 2 120 20 Q146 18 146 44 Q158 50 154 64 Q150 78 132 78 Z"
        fill={tone}
        stroke={INK}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <path d="M30 70 Q80 82 140 70" fill="none" stroke="#bfe3fb" strokeWidth={6} strokeLinecap="round" />
    </svg>
  );
}

/**
 * Full-width bumpy cloud edge. `position="bottom"` sits at the bottom of a night band and
 * fills downward with `fill` (normally the page paper colour) so the next section reads as "above the clouds".
 */
export function CloudEdge({
  className,
  fill = "var(--color-surface-0)",
  flip = false,
}: {
  className?: string;
  fill?: string;
  /** flip vertically (use at the top of a night band) */
  flip?: boolean;
}) {
  // A row of overlapping bumps generated deterministically.
  const bumps = [
    [0, 52, 46],
    [70, 38, 52],
    [150, 50, 44],
    [220, 30, 58],
    [310, 46, 48],
    [385, 34, 56],
    [470, 52, 42],
    [540, 28, 60],
    [635, 44, 50],
    [715, 36, 54],
    [800, 50, 46],
    [875, 30, 58],
    [965, 46, 48],
    [1040, 34, 56],
    [1125, 50, 44],
    [1200, 40, 52],
  ];
  const d =
    `M0 120 L0 ${bumps[0][1]} ` +
    bumps.map(([x, y, r]) => `A ${r} ${r} 0 0 1 ${x + r * 1.4} ${y + 4}`).join(" ") +
    " L1200 120 Z";
  return (
    <svg
      viewBox="0 0 1200 120"
      preserveAspectRatio="none"
      className={cn("pointer-events-none block h-[70px] w-full select-none md:h-[110px]", flip && "rotate-180", className)}
      aria-hidden
      focusable="false"
    >
      <path d={d} fill="#bfe3fb" transform="translate(0 -10)" />
      <path d={d} fill={fill} stroke={INK} strokeWidth={3} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
