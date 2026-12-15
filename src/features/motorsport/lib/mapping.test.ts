import { describe, expect, it } from "vitest";
import { meetingWindow, pickCurrentMeeting, sessionStatusFor, sessionsFromSchedule, weekendPhase } from "./calendar";
import { deriveStints, latestEntry, resolveEntryAt } from "./entries";
import { nationalityLabel, nationalityToIso3 } from "./nationality";
import { bestOf, combineDateTime, mapResultStatus, parseLapTime, toInt } from "./parse";
import { driverSlug, fixtureTeamSlug, idToSlug, meetingSlug, uniqueSlug } from "./slug";
import { computeSeasonStats } from "./stats";
import { normaliseHex, teamColorFor } from "./team-colors";

describe("slugs", () => {
  it("builds driver slugs with diacritics stripped", () => {
    expect(driverSlug("Max", "Verstappen")).toBe("max-verstappen");
    expect(driverSlug("Nico", "Hülkenberg")).toBe("nico-hulkenberg");
    expect(driverSlug("Sergio", "Pérez")).toBe("sergio-perez");
    expect(driverSlug("Andrea Kimi", "Antonelli")).toBe("andrea-kimi-antonelli");
    expect(driverSlug("Noah", "Strømsted")).toBe("noah-stromsted");
  });
  it("maps external ids and meetings", () => {
    expect(idToSlug("red_bull")).toBe("red-bull");
    expect(idToSlug("albert_park")).toBe("albert-park");
    expect(meetingSlug("F1", 2025, "Las Vegas Grand Prix")).toBe("f1-2025-las-vegas-grand-prix");
    expect(fixtureTeamSlug("F2", "Prema Racing")).toBe("f2-prema-racing");
  });
  it("allocates unique slugs with hint then counter", () => {
    const taken = new Set(["a", "a-1990"]);
    expect(uniqueSlug("b", (s) => taken.has(s))).toBe("b");
    expect(uniqueSlug("a", (s) => taken.has(s), 1991)).toBe("a-1991");
    expect(uniqueSlug("a", (s) => taken.has(s), 1990)).toBe("a-2");
  });
});

describe("parse", () => {
  it("parses lap times", () => {
    expect(parseLapTime("1:22.670")).toBe(82670);
    expect(parseLapTime("59.123")).toBe(59123);
    expect(parseLapTime("1:23:06.801")).toBe(4986801);
    expect(parseLapTime("")).toBeNull();
    expect(parseLapTime("DNF")).toBeNull();
    expect(bestOf(["1:19.507", "1:18.934", undefined])).toBe(78934);
    expect(bestOf([])).toBeNull();
  });
  it("maps Ergast statuses", () => {
    expect(mapResultStatus("1", "Finished")).toBe("CLASSIFIED");
    expect(mapResultStatus("15", "+1 Lap")).toBe("CLASSIFIED");
    expect(mapResultStatus("R", "Accident")).toBe("DNF");
    expect(mapResultStatus("W", "Did not start")).toBe("DNS");
    expect(mapResultStatus("22", "Did not start")).toBe("DNS");
    expect(mapResultStatus("D", "Disqualified")).toBe("DSQ");
    expect(mapResultStatus("N", "Retired")).toBe("NC");
  });
  it("combines date and time as UTC", () => {
    expect(combineDateTime("2026-03-08", "04:00:00Z")).toBe("2026-03-08T04:00:00.000Z");
    expect(combineDateTime("1990-03-11")).toBe("1990-03-11T00:00:00.000Z");
    expect(toInt("07")).toBe(7);
    expect(toInt(undefined)).toBeNull();
  });
});

describe("calendar", () => {
  const race = {
    date: "2026-03-08",
    time: "04:00:00Z",
    FirstPractice: { date: "2026-03-06", time: "01:30:00Z" },
    SprintQualifying: { date: "2026-03-06", time: "05:30:00Z" },
    Sprint: { date: "2026-03-07", time: "01:00:00Z" },
    Qualifying: { date: "2026-03-07", time: "05:00:00Z" },
  };
  it("expands a schedule into ordered sessions", () => {
    const s = sessionsFromSchedule(race);
    expect(s.map((x) => x.type)).toEqual(["PRACTICE_1", "SPRINT_QUALIFYING", "SPRINT", "QUALIFYING", "RACE"]);
    expect(meetingWindow(s)).toEqual({ startDate: "2026-03-06T01:30:00.000Z", endDate: "2026-03-08T04:00:00.000Z" });
  });
  it("computes weekend phase and featured meeting", () => {
    const m1 = { startDate: "2026-11-27T13:30:00.000Z", endDate: "2026-11-29T16:00:00.000Z" };
    const m2 = { startDate: "2026-12-04T09:30:00.000Z", endDate: "2026-12-06T13:00:00.000Z" };
    expect(weekendPhase(m2, new Date("2026-12-05T00:00:00Z"))).toBe("ONGOING");
    expect(weekendPhase(m2, new Date("2026-12-06T16:30:00Z"))).toBe("ONGOING");
    expect(weekendPhase(m2, new Date("2026-12-07T00:00:00Z"))).toBe("COMPLETED");
    expect(pickCurrentMeeting([m2, m1], new Date("2026-12-01T00:00:00Z"))).toBe(m2);
    expect(pickCurrentMeeting([m2, m1], new Date("2026-12-15T00:00:00Z"))).toBe(m2); // season over → last completed
    expect(pickCurrentMeeting([], new Date())).toBeNull();
  });
  it("derives session status", () => {
    const now = new Date("2026-03-07T02:30:00Z");
    expect(sessionStatusFor("2026-03-07T01:00:00Z", "SPRINT", false, now)).toBe("FINISHED");
    expect(sessionStatusFor("2026-03-07T05:00:00Z", "QUALIFYING", false, now)).toBe("SCHEDULED");
    expect(sessionStatusFor("2026-03-07T05:00:00Z", "QUALIFYING", true, now)).toBe("FINISHED");
  });
});

describe("season entries", () => {
  const a = (driverId: string, teamId: string, round: number, carNumber: number | null) => ({
    driverId,
    teamId,
    round,
    date: `2025-${String(round).padStart(2, "0")}-01T00:00:00.000Z`,
    carNumber,
  });
  it("splits a mid-season move into two stints", () => {
    const stints = deriveStints([a("lawson", "rb", 3, 30), a("lawson", "red_bull", 1, 30), a("lawson", "red_bull", 2, 30), a("lawson", "rb", 4, 30)]);
    expect(stints).toHaveLength(2);
    expect(stints[0]).toMatchObject({ teamId: "red_bull", firstRound: 1, lastRound: 2, carNumber: 30 });
    expect(stints[1]).toMatchObject({ teamId: "rb", firstRound: 3, lastRound: 4 });
  });
  it("uses the most frequent car number", () => {
    const [s] = deriveStints([a("x", "t", 1, 1), a("x", "t", 2, 4), a("x", "t", 3, 4)]);
    expect(s!.carNumber).toBe(4);
  });
  it("resolves the entry covering a date", () => {
    const e1 = { id: "1", startDate: "2025-01-01T00:00:00Z", endDate: "2025-02-01T00:00:00Z" };
    const e2 = { id: "2", startDate: "2025-03-01T00:00:00Z", endDate: "2025-04-01T00:00:00Z" };
    expect(resolveEntryAt([e1, e2], "2025-01-15T00:00:00Z")?.id).toBe("1");
    expect(resolveEntryAt([e1, e2], "2025-03-20T00:00:00Z")?.id).toBe("2");
    expect(resolveEntryAt([], "2025-03-20T00:00:00Z")).toBeNull();
    expect(latestEntry([e1, e2])?.id).toBe("2");
  });
});

describe("colours, nationality, stats", () => {
  it("prefers provider colour, then map, then neutral", () => {
    expect(teamColorFor("mclaren", "F47600").primary).toBe("#F47600");
    expect(teamColorFor("mclaren").primary).toBe("#FF8000");
    expect(teamColorFor("unknown_team").primary).toBe("#6B7482");
    expect(normaliseHex("zzz")).toBeNull();
  });
  it("maps demonyms to ISO3 and back", () => {
    expect(nationalityToIso3("British")).toBe("GBR");
    expect(nationalityToIso3("Martian")).toBe("Martian");
    expect(nationalityLabel("ARG")).toBe("Argentine");
    expect(nationalityLabel(null)).toBeNull();
  });
  it("aggregates real results", () => {
    const s = computeSeasonStats([
      { sessionType: "RACE", position: 1, status: "CLASSIFIED", points: 25 },
      { sessionType: "RACE", position: 3, status: "CLASSIFIED", points: 15 },
      { sessionType: "RACE", position: 18, status: "DNF", points: 0 },
      { sessionType: "RACE", position: 20, status: "DNS", points: 0 },
      { sessionType: "SPRINT", position: 1, status: "CLASSIFIED", points: 8 },
      { sessionType: "QUALIFYING", position: 1, status: "CLASSIFIED", points: 0 },
    ]);
    expect(s).toEqual({ starts: 3, wins: 1, podiums: 2, poles: 1, sprintWins: 1, dnfs: 1, bestFinish: 1, pointsFromResults: 48 });
  });
});
