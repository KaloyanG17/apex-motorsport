/** Pure calendar logic: Jolpica race → sessions, meeting windows, weekend phase. */
import type { SessionTypeCode } from "@/contracts/motorsport";
import { combineDateTime } from "./parse";

export interface DateTimeRef {
  date: string;
  time?: string | null;
}

export interface ErgastRaceSchedule {
  date: string;
  time?: string | null;
  FirstPractice?: DateTimeRef;
  SecondPractice?: DateTimeRef;
  ThirdPractice?: DateTimeRef;
  Qualifying?: DateTimeRef;
  Sprint?: DateTimeRef;
  SprintQualifying?: DateTimeRef;
  SprintShootout?: DateTimeRef;
}

export interface PlannedSession {
  type: SessionTypeCode;
  name: string;
  startsAt: string; // ISO UTC
}

const KEYS: [keyof ErgastRaceSchedule, SessionTypeCode, string][] = [
  ["FirstPractice", "PRACTICE_1", "Practice 1"],
  ["SecondPractice", "PRACTICE_2", "Practice 2"],
  ["ThirdPractice", "PRACTICE_3", "Practice 3"],
  ["SprintQualifying", "SPRINT_QUALIFYING", "Sprint Qualifying"],
  ["SprintShootout", "SPRINT_QUALIFYING", "Sprint Shootout"],
  ["Sprint", "SPRINT", "Sprint"],
  ["Qualifying", "QUALIFYING", "Qualifying"],
];

/** Typical session lengths, used ONLY to decide whether a weekend is ongoing (never displayed as data). */
export const NOMINAL_DURATION_MIN: Record<SessionTypeCode, number> = {
  PRACTICE_1: 60,
  PRACTICE_2: 60,
  PRACTICE_3: 60,
  SPRINT_QUALIFYING: 45,
  SPRINT: 60,
  QUALIFYING: 60,
  RACE: 120,
};

export function sessionsFromSchedule(race: ErgastRaceSchedule): PlannedSession[] {
  const out: PlannedSession[] = [];
  for (const [key, type, name] of KEYS) {
    const ref = race[key] as DateTimeRef | undefined;
    if (ref?.date) out.push({ type, name, startsAt: combineDateTime(ref.date, ref.time) });
  }
  out.push({ type: "RACE", name: "Race", startsAt: combineDateTime(race.date, race.time) });
  return out.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Meeting window = first session start → race start (date-only races start 00:00Z). */
export function meetingWindow(sessions: PlannedSession[]): { startDate: string; endDate: string } {
  const sorted = [...sessions].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { startDate: sorted[0]!.startsAt, endDate: sorted[sorted.length - 1]!.startsAt };
}

export type WeekendPhase = "UPCOMING" | "ONGOING" | "COMPLETED";

/** A meeting is ONGOING from its first session until 4h after its final session start. */
export function weekendPhase(m: { startDate: string; endDate: string }, now: Date): WeekendPhase {
  const start = Date.parse(m.startDate);
  const end = Date.parse(m.endDate) + 4 * 3600_000;
  const t = now.getTime();
  if (t < start) return "UPCOMING";
  if (t > end) return "COMPLETED";
  return "ONGOING";
}

/**
 * Pick the meeting to feature for a championship: ongoing, else next upcoming, else most recent completed.
 * Input need not be sorted.
 */
export function pickCurrentMeeting<T extends { startDate: string; endDate: string }>(meetings: T[], now: Date): T | null {
  if (!meetings.length) return null;
  const sorted = [...meetings].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const ongoing = sorted.find((m) => weekendPhase(m, now) === "ONGOING");
  if (ongoing) return ongoing;
  const next = sorted.find((m) => weekendPhase(m, now) === "UPCOMING");
  if (next) return next;
  return sorted[sorted.length - 1]!;
}

export function sessionStatusFor(
  startsAt: string,
  type: SessionTypeCode,
  hasResults: boolean,
  now: Date,
): "SCHEDULED" | "FINISHED" {
  if (hasResults) return "FINISHED";
  const end = Date.parse(startsAt) + NOMINAL_DURATION_MIN[type] * 60_000;
  return now.getTime() > end ? "FINISHED" : "SCHEDULED";
}
