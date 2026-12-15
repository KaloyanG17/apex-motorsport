"use client";

import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

const sizes = {
  xs: "size-6 text-[9px]",
  sm: "size-8 text-[11px]",
  md: "size-10 text-xs",
  lg: "size-14 text-base",
  xl: "size-24 text-2xl",
} as const;

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Driver headshot with initials fallback (missing or broken image) and a team-colour ring.
 * `code` (e.g. "VER") is preferred over initials when provided.
 * Decorative by default when a visible name sits next to it — pass `decorative={false}` otherwise.
 */
export function Avatar({
  name,
  src,
  color,
  code,
  size = "md",
  shape = "square",
  decorative = true,
  className,
}: {
  name: string;
  src?: string | null;
  /** team colour hex for the ring + fallback tint */
  color?: string | null;
  code?: string | null;
  size?: keyof typeof sizes;
  shape?: "square" | "circle";
  decorative?: boolean;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImg = !!src && failedSrc !== src;
  const ring = color ?? "var(--color-line-strong)";
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden bg-surface-3 font-display font-bold italic text-ink-1 [font-variation-settings:'wdth'_80]",
        shape === "circle" ? "rounded-full" : "rounded-sm",
        sizes[size],
        className,
      )}
      style={
        {
          boxShadow: `0 0 0 1.5px var(--color-surface-0), 0 0 0 3px ${ring}`,
          backgroundImage: !showImg && color ? `linear-gradient(135deg, ${color}33, transparent 70%)` : undefined,
        } as CSSProperties
      }
    >
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote headshots, unknown hosts
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="size-full object-cover object-top"
        />
      ) : (
        <span aria-hidden>{code ? code.slice(0, 3).toUpperCase() : initialsOf(name)}</span>
      )}
    </span>
  );
}
