import "server-only";
import { CHAMPIONSHIPS, type ChampionshipCode } from "@/contracts/common";
import type { MeetingSummary, ResultRow } from "@/contracts/motorsport";
import { db } from "@/server/db";
import { pickCurrentMeeting } from "../lib/calendar";
import { circuitTimeZone } from "../lib/circuit-timezones";
import { entryInclude, groupBy, meetingInclude, meetingSummaryOf, resultInclude, resultRowOf, type EntryRow } from "./mappers";
import { getCurrentSeason } from "./seasons";

export async function listMeetings(opts: { championship?: ChampionshipCode; season?: number } = {}): Promise<MeetingSummary[]> {
  const championship = opts.championship ?? "F1";
  const season = opts.season ?? (await getCurrentSeason(championship));
  const rows = await db.meeting.findMany({
    where: { season: { year: season, championship: { code: championship } } },
    include: meetingInclude,
    orderBy: { round: "asc" },
  });
  return rows.map(meetingSummaryOf);
}

export interface MeetingDetail extends MeetingSummary {
  /** keyed by SessionTypeCode (RACE, SPRINT, QUALIFYING). Starting grid = RACE rows by gridPosition. */
  results: Record<string, ResultRow[]>;
  officialName: string | null;
  timeZone: string | null;
  prev: { slug: string; name: string } | null;
  next: { slug: string; name: string } | null;
}

export async function getMeeting(slug: string): Promise<MeetingDetail | null> {
  const m = await db.meeting.findUnique({ where: { slug }, include: meetingInclude });
  if (!m) return null;
  const [results, entries, siblings] = await Promise.all([
    db.sessionResult.findMany({ where: { session: { meetingId: m.id } }, include: resultInclude }),
    db.driverSeasonEntry.findMany({ where: { seasonId: m.seasonId }, include: entryInclude }),
    db.meeting.findMany({ where: { seasonId: m.seasonId, round: { in: [m.round - 1, m.round + 1] } }, select: { slug: true, name: true, round: true } }),
  ]);
  const byDriver = groupBy(entries as EntryRow[], (e) => e.driverId);
  const grouped: Record<string, ResultRow[]> = {};
  for (const r of results) (grouped[r.session.type] ??= []).push(resultRowOf(r, byDriver));
  for (const k of Object.keys(grouped)) grouped[k]!.sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  const sib = (round: number) => {
    const s = siblings.find((x) => x.round === round);
    return s ? { slug: s.slug, name: s.name } : null;
  };
  return {
    ...meetingSummaryOf(m),
    results: grouped,
    officialName: m.officialName,
    timeZone: circuitTimeZone(m.circuit.slug),
    prev: sib(m.round - 1),
    next: sib(m.round + 1),
  };
}

/** All meetings held at a circuit (any championship/season), newest first. Null if the circuit is unknown. */
export async function listMeetingsAtCircuit(
  circuitSlug: string,
): Promise<{ circuit: { slug: string; name: string; locality: string | null; country: string | null }; meetings: MeetingSummary[] } | null> {
  const circuit = await db.circuit.findUnique({ where: { slug: circuitSlug } });
  if (!circuit) return null;
  const rows = await db.meeting.findMany({ where: { circuitId: circuit.id }, include: meetingInclude, orderBy: { startDate: "desc" } });
  return {
    circuit: { slug: circuit.slug, name: circuit.name, locality: circuit.locality, country: circuit.country },
    meetings: rows.map(meetingSummaryOf),
  };
}

export async function getUpcomingMeetings(opts: { limit: number; championship?: ChampionshipCode }): Promise<MeetingSummary[]> {
  const now = new Date();
  const rows = await db.meeting.findMany({
    where: {
      endDate: { gte: new Date(now.getTime() - 4 * 3600_000) },
      ...(opts.championship ? { season: { championship: { code: opts.championship } } } : {}),
    },
    include: meetingInclude,
    orderBy: { startDate: "asc" },
    take: opts.limit,
  });
  return rows.map(meetingSummaryOf);
}

/**
 * Ongoing → next upcoming → most recent completed meeting, per championship.
 * Consumers label it honestly with `weekendPhase(meeting, now)` from `@/features/motorsport/lib/calendar`
 * (e.g. after the finale with no next calendar published this returns the finale, phase COMPLETED).
 */
export async function getCurrentWeekend(): Promise<Partial<Record<ChampionshipCode, MeetingSummary | null>>> {
  const now = new Date();
  const out: Partial<Record<ChampionshipCode, MeetingSummary | null>> = {};
  for (const code of CHAMPIONSHIPS) {
    const rows = await db.meeting.findMany({
      where: {
        season: { championship: { code } },
        startDate: { gte: new Date(now.getTime() - 400 * 86400_000), lte: new Date(now.getTime() + 400 * 86400_000) },
      },
      include: meetingInclude,
    });
    const pick = pickCurrentMeeting(
      rows.map((r) => ({ r, startDate: r.startDate.toISOString(), endDate: r.endDate.toISOString() })),
      now,
    );
    out[code] = pick ? meetingSummaryOf(pick.r) : null;
  }
  return out;
}
