/** Deterministic (UTC) formatters safe for server rendering. Client-local times use <LocalTime>. */
import type { SessionTypeCode } from "@/contracts/motorsport";

const utc = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts });
const dDay = utc({ day: "numeric" });
const dDayMonth = utc({ day: "numeric", month: "short" });
const dWeekdayTime = utc({ weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dFull = utc({ day: "numeric", month: "short", year: "numeric" });

const valid = (iso: string | null | undefined): Date | null => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function formatDateRange(startIso: string, endIso: string): string {
  const s = valid(startIso);
  const e = valid(endIso);
  if (!s) return "TBC";
  if (!e || s.toISOString().slice(0, 10) === e.toISOString().slice(0, 10)) return dDayMonth.format(s);
  if (s.getUTCMonth() === e.getUTCMonth()) return `${dDay.format(s)}–${dDayMonth.format(e)}`;
  return `${dDayMonth.format(s)} – ${dDayMonth.format(e)}`;
}

export function formatDate(iso: string | null | undefined): string {
  const d = valid(iso);
  return d ? dFull.format(d) : "—";
}

export function formatDayMonth(iso: string | null | undefined): string {
  const d = valid(iso);
  return d ? dDayMonth.format(d) : "—";
}

export function formatSessionUtc(iso: string | null | undefined): string {
  const d = valid(iso);
  return d ? `${dWeekdayTime.format(d)} UTC` : "TBC";
}

/** "now", "12m", "3h", "2d", else "4 Mar". `now` must come from a request-time render. */
export function timeAgo(iso: string, now: number): string {
  const d = valid(iso);
  if (!d) return "";
  const s = Math.round((now - d.getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d`;
  return dDayMonth.format(d);
}

export const SESSION_SHORT: Record<SessionTypeCode, string> = {
  PRACTICE_1: "FP1",
  PRACTICE_2: "FP2",
  PRACTICE_3: "FP3",
  SPRINT_QUALIFYING: "SQ",
  SPRINT: "Sprint",
  QUALIFYING: "Quali",
  RACE: "Race",
};
