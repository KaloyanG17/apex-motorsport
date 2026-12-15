import { cn } from "@/lib/utils";

export type TyreCompound = "SOFT" | "MEDIUM" | "HARD" | "INTERMEDIATE" | "WET";

const spec: Record<TyreCompound, { letter: string; name: string; ring: string; text: string }> = {
  SOFT: { letter: "S", name: "Soft", ring: "border-tyre-soft", text: "text-tyre-soft" },
  MEDIUM: { letter: "M", name: "Medium", ring: "border-tyre-medium", text: "text-tyre-medium" },
  HARD: { letter: "H", name: "Hard", ring: "border-tyre-hard", text: "text-tyre-hard" },
  INTERMEDIATE: { letter: "I", name: "Intermediate", ring: "border-tyre-inter", text: "text-tyre-inter" },
  WET: { letter: "W", name: "Wet", ring: "border-tyre-wet", text: "text-[#3d9bea]" },
};

/** Normalises provider strings ("SOFT", "s", "Inter", "INTERMEDIATE", "W") → TyreCompound | null. */
export function normaliseCompound(input: string | null | undefined): TyreCompound | null {
  if (!input) return null;
  const v = input.trim().toUpperCase();
  if (v === "S" || v.startsWith("SOFT") || v === "SUPERSOFT" || v === "ULTRASOFT" || v === "HYPERSOFT") return "SOFT";
  if (v === "M" || v.startsWith("MED")) return "MEDIUM";
  if (v === "H" || v.startsWith("HARD")) return "HARD";
  if (v === "I" || v.startsWith("INTER")) return "INTERMEDIATE";
  if (v === "W" || v.startsWith("WET")) return "WET";
  return null;
}

const sizes = { sm: "size-5 text-[10px] border-[2.5px]", md: "size-6 text-[11px] border-[3px]", lg: "size-8 text-sm border-[3.5px]" } as const;

/**
 * Pirelli-style tyre marker: coloured sidewall ring + compound letter.
 * Accepts raw provider strings. Unknown compounds render a neutral "?" marker (never guessed).
 */
export function TyreBadge({
  compound,
  ageLaps,
  showLabel = false,
  size = "md",
  className,
}: {
  compound: string | null | undefined;
  /** Laps on this set; rendered as "12L" after the badge. */
  ageLaps?: number | null;
  showLabel?: boolean;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const c = normaliseCompound(compound);
  const s = c ? spec[c] : null;
  const label = s ? `${s.name} tyre` : "Unknown tyre";
  const full = ageLaps != null ? `${label}, ${ageLaps} laps old` : label;
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} title={full}>
      <span
        role="img"
        aria-label={full}
        className={cn(
          "inline-grid shrink-0 place-items-center rounded-full bg-surface-0 font-mono font-bold leading-none",
          sizes[size],
          s ? [s.ring, s.text] : "border-ink-4 text-ink-3",
        )}
      >
        <span aria-hidden>{s ? s.letter : "?"}</span>
      </span>
      {showLabel && (
        <span aria-hidden className="text-xs text-ink-2">
          {s ? s.name : "Unknown"}
        </span>
      )}
      {ageLaps != null && (
        <span aria-hidden className="type-data text-[11px] text-ink-3">
          {ageLaps}L
        </span>
      )}
    </span>
  );
}
