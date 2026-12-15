import { describe, expect, it } from "vitest";
import {
  DriverSchema,
  IntervalSchema,
  LapSchema,
  MeetingSchema,
  parseRows,
  PitSchema,
  PositionSchema,
  RaceControlSchema,
  SessionSchema,
  StintSchema,
  WeatherSchema,
  CarDataSchema,
  LocationSchema,
} from "../providers/openf1-schemas";
import {
  buildSessionState,
  determineMode,
  formatGap,
  mergeDated,
  mergeLaps,
  mergeTelemetry,
  pickFastestLap,
  type SessionBundle,
} from "./normalise";
// Real, trimmed OpenF1 responses — 2026 Abu Dhabi GP race (session 11436), drivers 3/1/63/41.
import session from "./__fixtures__/session-11436.json";
import meeting from "./__fixtures__/meeting-1302.json";
import drivers from "./__fixtures__/drivers-11436.json";
import positions from "./__fixtures__/position-11436.json";
import intervals from "./__fixtures__/intervals-11436.json";
import laps from "./__fixtures__/laps-11436.json";
import stints from "./__fixtures__/stints-11436.json";
import pits from "./__fixtures__/pit-11436.json";
import raceControl from "./__fixtures__/race_control-11436.json";
import weather from "./__fixtures__/weather-11436.json";
import carData from "./__fixtures__/car_data-9835-1.json";
import location from "./__fixtures__/location-9835-1.json";
import quali from "./__fixtures__/lap-9835-1.json";

function bundle(): SessionBundle {
  return {
    session: parseRows(SessionSchema, session)[0],
    meeting: parseRows(MeetingSchema, meeting)[0],
    drivers: parseRows(DriverSchema, drivers),
    positions: parseRows(PositionSchema, positions),
    intervals: parseRows(IntervalSchema, intervals),
    laps: parseRows(LapSchema, laps),
    stints: parseRows(StintSchema, stints),
    pits: parseRows(PitSchema, pits),
    raceControl: parseRows(RaceControlSchema, raceControl),
    weather: parseRows(WeatherSchema, weather),
    results: [],
  };
}

const NOW = new Date("2026-12-15T12:00:00Z");

describe("OpenF1 schemas", () => {
  it("parse every recorded fixture row", () => {
    const b = bundle();
    expect(b.drivers).toHaveLength(4);
    expect(b.positions.length).toBe(positions.length);
    expect(b.intervals.length).toBe(intervals.length);
    expect(b.laps.length).toBe(laps.length);
    expect(b.raceControl.length).toBe(raceControl.length);
    expect(parseRows(CarDataSchema, carData).length).toBe(carData.length);
    expect(parseRows(LocationSchema, location).length).toBe(location.length);
  });
  it("keeps string gaps and null sector times", () => {
    expect(parseRows(IntervalSchema, [{ date: "x", driver_number: 1, gap_to_leader: "+1 LAP", interval: null }])[0]).toMatchObject({
      gap_to_leader: "+1 LAP",
      interval: null,
    });
    const lin = bundle().laps.find((l) => l.driver_number === 41)!;
    expect(lin.lap_duration).toBeNull();
  });
  it("drops invalid rows instead of failing", () => {
    expect(parseRows(PositionSchema, [{ date: "d", driver_number: 1, position: 1 }, { nope: true }])).toHaveLength(1);
    expect(parseRows(PositionSchema, { detail: "No results found." })).toEqual([]);
  });
});

describe("determineMode", () => {
  const base = { dateStart: "2026-12-06T13:00:00Z", dateEnd: "2026-12-06T15:00:00Z" };
  it("LIVE only inside the window with data < 60s old", () => {
    const now = new Date("2026-12-06T14:00:00Z");
    expect(determineMode({ ...base, now, hasData: true, newestDataAt: "2026-12-06T13:59:30Z" })).toBe("LIVE");
    expect(determineMode({ ...base, now, hasData: true, newestDataAt: "2026-12-06T13:58:30Z" })).toBe("HISTORICAL");
  });
  it("never LIVE outside the window even with fresh-looking data", () => {
    const now = new Date("2026-12-07T10:00:00Z");
    expect(determineMode({ ...base, now, hasData: true, newestDataAt: "2026-12-07T09:59:59Z" })).toBe("HISTORICAL");
  });
  it("UNAVAILABLE without data", () => {
    expect(determineMode({ ...base, now: NOW, hasData: false, newestDataAt: null })).toBe("UNAVAILABLE");
    expect(determineMode({ ...base, now: new Date("2026-12-06T14:00:00Z"), hasData: false, newestDataAt: null })).toBe("UNAVAILABLE");
  });
});

describe("buildSessionState (2026 Abu Dhabi race)", () => {
  const state = buildSessionState(bundle(), { now: NOW, fetchedAt: NOW, slugByNumber: new Map([[3, "max-verstappen"]]) });

  it("labels a finished session HISTORICAL with provider provenance", () => {
    expect(state.mode).toBe("HISTORICAL");
    expect(state.sessionKey).toBe("11436");
    expect(state.meetingName).toBe("Abu Dhabi Grand Prix");
    expect(state.sessionName).toBe("Race");
    expect(state.status).toBe("Finished");
    expect(state.provenance).toEqual({ source: "openf1", updatedAt: "2026-12-06T14:38:27.000Z", isFixture: false });
  });

  it("orders by latest position and resolves slugs", () => {
    expect(state.timing.map((r) => [r.position, r.code])).toEqual([
      [1, "VER"],
      [4, "NOR"],
      [5, "RUS"],
      [22, "LIN"],
    ]);
    expect(state.timing[0].driverSlug).toBe("max-verstappen");
    expect(state.timing[1].driverSlug).toBeNull();
  });

  it("builds timing rows from laps, stints, pits and intervals", () => {
    const ver = state.timing[0];
    expect(ver).toMatchObject({
      gapToLeader: null,
      interval: null,
      bestLapMs: 87335,
      lastLapMs: 88575,
      sectorsMs: [18162, 37115, 33298],
      tyre: { compound: "SOFT", ageLaps: 23 },
      pitStops: 2,
      speedTrapKph: 328,
      teamColor: expect.stringMatching(/^#[0-9A-F]{6}$/i),
    });
    const rus = state.timing[2];
    expect(rus).toMatchObject({ gapToLeader: "+9.533", interval: "+0.743", tyre: { compound: "SOFT", ageLaps: 28 }, pitStops: 2 });
    expect(state.timing[1].tyre).toEqual({ compound: "MEDIUM", ageLaps: 26 });
  });

  it("drops stale intervals for retired cars and never invents lap times", () => {
    const lin = state.timing[3];
    expect(lin.gapToLeader).toBeNull();
    expect(lin.bestLapMs).toBeNull();
    expect(lin.lastLapMs).toBeNull();
    expect(lin.pitStops).toBe(0);
  });

  it("derives lap counter, race control feed, weather and insights", () => {
    expect(state.lap).toBe(58);
    expect(state.totalLaps).toBe(58);
    expect(state.raceControl[0].message).toMatch(/BLACK AND WHITE/);
    expect(state.raceControl.at(-1)!.at <= state.raceControl[0].at).toBe(true);
    expect(state.weather).toMatchObject({ airTempC: 25.4, trackTempC: 28.8, rainfall: false });
    expect(state.insights!.overallBestLapMs).toBe(87335);
    expect(state.insights!.trackStatus).toBe("GREEN");
    expect(state.insights!.isRaceLike).toBe(true);
  });
});

describe("helpers", () => {
  it("formatGap", () => {
    expect(formatGap(1.2)).toBe("+1.200");
    expect(formatGap("+1 LAP")).toBe("+1 LAP");
    expect(formatGap(null)).toBeNull();
  });
  it("mergeLaps keeps the newest version of a lap", () => {
    const a = parseRows(LapSchema, [{ driver_number: 1, lap_number: 5, lap_duration: null }]);
    const b = parseRows(LapSchema, [{ driver_number: 1, lap_number: 5, lap_duration: 90.1 }]);
    expect(mergeLaps(a, b)).toHaveLength(1);
    expect(mergeLaps(a, b)[0].lap_duration).toBe(90.1);
  });
  it("mergeDated de-duplicates", () => {
    const rows = [{ date: "a", v: 1 }];
    expect(mergeDated(rows, [{ date: "a", v: 1 }, { date: "b", v: 2 }], (r) => r.date)).toHaveLength(2);
  });
  it("pickFastestLap ignores untimed laps", () => {
    expect(pickFastestLap(bundle().laps.filter((l) => l.driver_number === 3))!.lap_number).toBe(36);
    expect(pickFastestLap(bundle().laps.filter((l) => l.driver_number === 41))).toBeNull();
  });
});

describe("mergeTelemetry (2025 Abu Dhabi Q, VER lap 17)", () => {
  const lap = parseRows(LapSchema, quali)[0];
  const merged = mergeTelemetry(parseRows(LocationSchema, location), parseRows(CarDataSchema, carData), lap.date_start!);
  it("aligns car_data to every location sample", () => {
    expect(merged.length).toBeGreaterThan(280);
    expect(merged[0].t).toBeLessThan(500);
    expect(merged.at(-1)!.t).toBeLessThanOrEqual(lap.lap_duration! * 1000 + 500);
    expect(merged.filter((s) => s.speedKph != null).length / merged.length).toBeGreaterThan(0.95);
    for (let i = 1; i < merged.length; i++) expect(merged[i].t).toBeGreaterThanOrEqual(merged[i - 1].t);
  });
  it("has realistic values", () => {
    const max = Math.max(...merged.map((s) => s.speedKph ?? 0));
    expect(max).toBeGreaterThan(300);
    expect(max).toBeLessThan(360);
    expect(merged.some((s) => (s.drs ?? 0) >= 10)).toBe(true);
  });
});
