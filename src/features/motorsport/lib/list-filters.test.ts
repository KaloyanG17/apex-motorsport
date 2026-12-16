import { describe, expect, it } from "vitest";
import type { DriverSummary, MeetingSummary, TeamSummary } from "@/contracts/motorsport";
import {
  driverFacets,
  filterDrivers,
  filterMeetings,
  filterTeams,
  fold,
  matchesQuery,
  parseDriverFilters,
  parseRaceFilters,
} from "./list-filters";

const prov = { source: "test", updatedAt: null, isFixture: false } as unknown as DriverSummary["provenance"];
const team = (slug: string, name: string): TeamSummary => ({
  id: slug,
  slug,
  name,
  logoUrl: null,
  primaryColor: "#000000",
  secondaryColor: null,
  championship: "F1",
});
const driver = (p: Partial<DriverSummary> & Pick<DriverSummary, "lastName">): DriverSummary => ({
  id: p.lastName,
  slug: p.lastName.toLowerCase(),
  firstName: "X",
  code: null,
  nationality: null,
  imageUrl: null,
  championship: "F1",
  carNumber: null,
  team: null,
  provenance: prov,
  ...p,
});

const drivers = [
  driver({ firstName: "Sergio", lastName: "Pérez", code: "PER", nationality: "MEX", carNumber: 11, team: team("cadillac", "Cadillac") }),
  driver({ firstName: "Lando", lastName: "Norris", code: "NOR", nationality: "GBR", carNumber: 1, team: team("mclaren", "McLaren") }),
  driver({ firstName: "Oscar", lastName: "Piastri", code: "PIA", nationality: "AUS", carNumber: 81, team: team("mclaren", "McLaren") }),
];

describe("text matching", () => {
  it("folds accents and case", () => {
    expect(fold("Pérez ")).toBe("perez");
    expect(matchesQuery("perez", "Sergio", "Pérez")).toBe(true);
  });
  it("requires every term", () => {
    expect(matchesQuery("lando mclaren", "Lando", "Norris", "McLaren")).toBe(true);
    expect(matchesQuery("lando ferrari", "Lando", "Norris", "McLaren")).toBe(false);
  });
  it("empty query matches everything", () => {
    expect(matchesQuery("   ", "anything")).toBe(true);
  });
});

describe("drivers", () => {
  it("parses params leniently", () => {
    expect(parseDriverFilters({ sort: "bogus", q: ["a", "b"] })).toEqual({ q: "a", team: "", nat: "", sort: "standings" });
  });
  it("filters by query, team and nationality together", () => {
    const f = parseDriverFilters({ team: "mclaren" });
    expect(filterDrivers(drivers, f).map((d) => d.lastName)).toEqual(["Norris", "Piastri"]);
    expect(filterDrivers(drivers, { ...f, nat: "AUS" }).map((d) => d.lastName)).toEqual(["Piastri"]);
    expect(filterDrivers(drivers, parseDriverFilters({ q: "81" })).map((d) => d.lastName)).toEqual(["Piastri"]);
    expect(filterDrivers(drivers, parseDriverFilters({ q: "british" })).map((d) => d.lastName)).toEqual(["Norris"]);
  });
  it("sorts by name and number without mutating input", () => {
    const before = drivers.map((d) => d.lastName);
    expect(filterDrivers(drivers, parseDriverFilters({ sort: "name" })).map((d) => d.lastName)).toEqual(["Norris", "Pérez", "Piastri"]);
    expect(filterDrivers(drivers, parseDriverFilters({ sort: "number" })).map((d) => d.carNumber)).toEqual([1, 11, 81]);
    expect(drivers.map((d) => d.lastName)).toEqual(before);
  });
  it("builds facets with counts", () => {
    const f = driverFacets(drivers);
    expect(f.teams).toEqual([
      { value: "cadillac", label: "Cadillac", count: 1 },
      { value: "mclaren", label: "McLaren", count: 2 },
    ]);
    expect(f.nationalities.map((n) => n.value)).toEqual(["AUS", "GBR", "MEX"]);
  });
});

describe("teams", () => {
  it("matches team name or a driver in its line-up", () => {
    const teams = [team("cadillac", "Cadillac"), team("mclaren", "McLaren")];
    expect(filterTeams(teams, drivers, "piastri").map((t) => t.slug)).toEqual(["mclaren"]);
    expect(filterTeams(teams, drivers, "cadi").map((t) => t.slug)).toEqual(["cadillac"]);
    expect(filterTeams(teams, drivers, "")).toHaveLength(2);
  });
});

describe("races", () => {
  const meeting = (round: number, name: string, startDate: string, endDate: string, country: string): MeetingSummary => ({
    id: String(round),
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    championship: "F1",
    season: 2026,
    round,
    name,
    country,
    startDate,
    endDate,
    circuit: { id: "c", slug: "c", name: `${country} circuit`, locality: null, country, lengthKm: null, turns: null },
    sessions: [],
    provenance: prov,
  });
  const meetings = [
    meeting(1, "Australian Grand Prix", "2026-03-06", "2026-03-08", "Australia"),
    meeting(16, "Italian Grand Prix", "2026-09-04", "2026-09-06", "Italy"),
    meeting(24, "Abu Dhabi Grand Prix", "2026-12-18", "2026-12-20", "UAE"),
  ];
  const now = new Date("2026-12-16T12:00:00Z");

  it("filters by status", () => {
    expect(filterMeetings(meetings, now, parseRaceFilters({ status: "upcoming" })).map((m) => m.round)).toEqual([24]);
    expect(filterMeetings(meetings, now, parseRaceFilters({ status: "completed" })).map((m) => m.round)).toEqual([1, 16]);
    expect(filterMeetings(meetings, now, parseRaceFilters({ status: "nope" }))).toHaveLength(3);
  });
  it("searches name, country and round", () => {
    expect(filterMeetings(meetings, now, parseRaceFilters({ q: "italy" })).map((m) => m.round)).toEqual([16]);
    expect(filterMeetings(meetings, now, parseRaceFilters({ q: "r24" })).map((m) => m.round)).toEqual([24]);
  });
});
