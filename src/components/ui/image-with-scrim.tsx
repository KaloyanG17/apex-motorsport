import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const ratios = {
  "16/9": "aspect-video",
  "3/2": "aspect-[3/2]",
  "4/3": "aspect-[4/3]",
  "1/1": "aspect-square",
  "21/9": "aspect-[21/9]",
  "4/5": "aspect-[4/5]",
} as const;

const scrims = {
  bottom: "scrim-bottom",
  left: "scrim-left",
  full: "scrim-full",
  none: "",
} as const;

/**
 * Remote editorial image with a legibility scrim and an overlay slot (headline, badges).
 * Uses a plain <img loading="lazy" referrerPolicy="no-referrer"> per ARCHITECTURE §5 (remote news hosts).
 * Missing src renders a hatched placeholder — never a stock/fake image.
 */
export function ImageWithScrim({
  src,
  alt,
  ratio = "16/9",
  scrim = "bottom",
  priority = false,
  zoomOnHover = false,
  credit,
  className,
  imgClassName,
  children,
}: {
  src: string | null | undefined;
  /** Empty string for decorative images (when the headline already describes it). */
  alt: string;
  ratio?: keyof typeof ratios | "none";
  scrim?: keyof typeof scrims;
  /** eager-load + high fetch priority (hero only) */
  priority?: boolean;
  /** subtle scale on parent hover — parent needs the `group` class */
  zoomOnHover?: boolean;
  /** photo credit, rendered small top-right */
  credit?: string | null;
  className?: string;
  imgClassName?: string;
  /** overlay content, anchored bottom-left */
  children?: ReactNode;
}) {
  return (
    <div className={cn("relative isolate overflow-hidden bg-surface-2", ratio !== "none" && ratios[ratio], className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote publisher images (see ARCHITECTURE §5)
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          referrerPolicy="no-referrer"
          className={cn(
            "absolute inset-0 -z-10 size-full object-cover",
            zoomOnHover && "transition-transform duration-500 ease-apex group-hover:scale-[1.03]",
            imgClassName,
          )}
        />
      ) : (
        <div aria-hidden className="hatch absolute inset-0 -z-10" />
      )}
      {scrim !== "none" && <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-[5]", scrims[scrim])} />}
      {credit && (
        <span className="absolute right-2 top-2 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-[#101421]">{credit}</span>
      )}
      {/* Overlay text sits on the navy scrim → night palette so ink tokens render light. */}
      {children && <div className="theme-night absolute inset-x-0 bottom-0 p-4 md:p-6">{children}</div>}
    </div>
  );
}
