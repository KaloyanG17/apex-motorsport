/** Display formatting for timing data (pure, deterministic across server/client — always UTC). */

export function formatLapTime(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  const total = ms / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return m > 0 ? `${m}:${s.toFixed(3).padStart(6, "0")}` : s.toFixed(3);
}

export function formatSector(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  return (ms / 1000).toFixed(3);
}

export function formatUtc(iso: string | null | undefined, withDate = true): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const opts: Intl.DateTimeFormatOptions = withDate
    ? { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", hour12: false }
    : { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC", hour12: false };
  return `${new Intl.DateTimeFormat("en-GB", opts).format(d)} UTC`;
}

export type TimingTone = "overall" | "personal" | "normal";

/** Purple = session best, green = personal best, else normal. */
export function timingTone(value: number | null, overallBest: number | null, personalBest: number | null): TimingTone {
  if (value == null) return "normal";
  if (overallBest != null && value <= overallBest) return "overall";
  if (personalBest != null && value <= personalBest) return "personal";
  return "normal";
}

export const COMPOUNDS: Record<string, { letter: string; className: string; label: string }> = {
  SOFT: { letter: "S", className: "text-tyre-soft border-tyre-soft", label: "Soft" },
  MEDIUM: { letter: "M", className: "text-tyre-medium border-tyre-medium", label: "Medium" },
  HARD: { letter: "H", className: "text-tyre-hard border-tyre-hard", label: "Hard" },
  INTERMEDIATE: { letter: "I", className: "text-tyre-inter border-tyre-inter", label: "Intermediate" },
  WET: { letter: "W", className: "text-tyre-wet border-tyre-wet", label: "Wet" },
};
