/** Pure display formatting for motorsport UI (deterministic: explicit time zones, en-GB). */
import type { ResultRow } from "@/contracts/motorsport";

export function formatRaceTime(ms: number | null | undefined): string {
  if (ms == null) return "—";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  const s = ((ms % 60_000) / 1000).toFixed(3).padStart(6, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function formatLap(ms: number | null | undefined): string {
  if (ms == null) return "—";
  const m = Math.floor(ms / 60_000);
  const s = ((ms % 60_000) / 1000).toFixed(3).padStart(6, "0");
  return m > 0 ? `${m}:${s}` : s;
}

export function formatGap(ms: number | null | undefined): string {
  if (ms == null) return "—";
  return `+${(ms / 1000).toFixed(3)}s`;
}

export function statusLabel(r: Pick<ResultRow, "status">): string {
  return { CLASSIFIED: "", DNF: "DNF", DNS: "DNS", DSQ: "DSQ", NC: "NC" }[r.status];
}

/** Race result "time / gap" column: winner total time, others gap, lapped cars "+N laps". */
export function resultTimeCell(r: ResultRow, winnerLaps: number | null): string {
  if (r.status !== "CLASSIFIED") return statusLabel(r);
  if (r.position === 1) return formatRaceTime(r.timeMs);
  if (r.gapMs != null) return formatGap(r.gapMs);
  if (winnerLaps != null && r.laps != null && r.laps < winnerLaps) {
    const n = winnerLaps - r.laps;
    return `+${n} lap${n > 1 ? "s" : ""}`;
  }
  return "—";
}

export function formatPoints(p: number | null | undefined): string {
  if (p == null) return "—";
  return Number.isInteger(p) ? String(p) : p.toFixed(1);
}

const dm = (iso: string, tz = "UTC") => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz });

export function formatDateRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  const year = e.getUTCFullYear();
  if (s.getUTCMonth() === e.getUTCMonth()) {
    return `${s.getUTCDate()}–${e.getUTCDate()} ${e.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })} ${year}`;
  }
  return `${dm(startIso)} – ${dm(endIso)} ${year}`;
}

export function formatDateTime(iso: string, timeZone = "UTC"): { day: string; time: string } {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone }),
  };
}

export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function ageOn(dobIso: string, atIso: string): number {
  const d = new Date(dobIso);
  const a = new Date(atIso);
  let age = a.getUTCFullYear() - d.getUTCFullYear();
  if (a.getUTCMonth() < d.getUTCMonth() || (a.getUTCMonth() === d.getUTCMonth() && a.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}
