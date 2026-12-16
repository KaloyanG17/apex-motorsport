import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

const sizes = {
  sm: "text-2xl",
  md: "text-4xl",
  lg: "text-5xl md:text-6xl",
  xl: "text-6xl md:text-8xl",
} as const;

/**
 * Big number + label. For stats rows on driver/team profiles and race summaries.
 * `value` null renders an em dash — never invent a number.
 */
export function StatBlock({
  value,
  label,
  unit,
  sublabel,
  accent,
  size = "md",
  align = "left",
  className,
}: {
  value: ReactNode | null | undefined;
  label: string;
  unit?: string;
  sublabel?: ReactNode;
  /** Colour for the leading bar (team / championship colour) */
  accent?: string;
  size?: keyof typeof sizes;
  align?: "left" | "right";
  className?: string;
}) {
  const missing = value == null || value === "";
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5",
        align === "right" && "items-end text-right",
        className,
      )}
      style={accent ? ({ "--team": accent } as CSSProperties) : undefined}
    >
      {accent && <span aria-hidden className="mb-1 block h-2 w-10 rounded-full border-2 border-line-strong" style={{ backgroundColor: accent }} />}
      <p className="type-eyebrow order-2">{label}</p>
      <p className="order-1 flex items-baseline gap-1">
        <span className={cn("type-number text-ink-1", sizes[size], missing && "text-ink-4")}>
          {missing ? "—" : value}
        </span>
        {unit && !missing && <span className="text-xs font-bold uppercase text-ink-3">{unit}</span>}
      </p>
      {sublabel && <div className="order-3 type-meta">{sublabel}</div>}
    </div>
  );
}

/** Grid of StatBlocks as small stickers. */
export function StatGrid({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 [&>div]:rounded-[14px] [&>div]:border-2 [&>div]:border-line-strong [&>div]:bg-surface-1 [&>div]:p-4 [&>div]:shadow-sticker-sm [&>div:nth-child(4n+1)]:bg-sky/40 [&>div:nth-child(4n+3)]:bg-grass/40",
        className,
      )}
    >
      {children}
    </div>
  );
}
