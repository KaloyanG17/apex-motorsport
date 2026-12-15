import { describe, expect, it } from "vitest";
import { NewsFilterSchema, type NewsFilterInput } from "@/contracts/news";
import { parseNewsFilterStrict } from "./strict-params";
import { buildNewsWhere, decodeCursor, encodeCursor, IMPOSSIBLE, scoreRelevance, SESSION_TYPE_WHERE, type ResolvedIds } from "./filter-where";

const ids: ResolvedIds = {
  drivers: new Map([
    ["max-verstappen", "V"],
    ["george-russell", "R"],
    ["lando-norris", "N"],
  ]),
  teams: new Map([
    ["ferrari", "FER"],
    ["mercedes", "MER"],
  ]),
  meetings: new Map([["f1-2025-las-vegas", "LV"]]),
  publishers: new Map([["autosport-f1", "SRC1"]]),
  championships: new Map([
    ["F1", "C1"],
    ["F2", "C2"],
  ]),
};
const f = (i: NewsFilterInput) => NewsFilterSchema.parse(i);
const and = (w: ReturnType<typeof buildNewsWhere>) => w.AND as unknown[];

describe("buildNewsWhere", () => {
  it("excludes duplicates even with an empty filter", () => {
    expect(buildNewsWhere(f({}), ids)).toEqual({ AND: [{ duplicateOfId: null }] });
  });

  it("drivers ANY + meeting + F1 ⇒ (V OR R) AND LV AND F1", () => {
    const w = buildNewsWhere(
      f({ drivers: ["max-verstappen", "george-russell"], meetings: ["f1-2025-las-vegas"], championships: ["F1"] }),
      ids,
    );
    expect(and(w)).toEqual([
      { duplicateOfId: null },
      { championships: { some: { championshipId: { in: ["C1"] } } } },
      { drivers: { some: { driverId: { in: ["V", "R"] } } } },
      { meetings: { some: { meetingId: { in: ["LV"] } } } },
    ]);
  });

  it("drivers ALL ⇒ V AND R (one relation clause per driver)", () => {
    const w = buildNewsWhere(f({ drivers: ["max-verstappen", "george-russell"], driverMode: "ALL" }), ids);
    expect(and(w)).toEqual([
      { duplicateOfId: null },
      { drivers: { some: { driverId: "V" } } },
      { drivers: { some: { driverId: "R" } } },
    ]);
  });

  it("applies minRelevance to the association confidence", () => {
    const w = buildNewsWhere(f({ teams: ["ferrari"], minRelevance: 0.7 }), ids);
    expect(and(w)[1]).toEqual({ teams: { some: { teamId: { in: ["FER"] }, confidence: { gte: 0.7 } } } });
  });

  it("minRelevance without entity filters requires some confident association", () => {
    const w = buildNewsWhere(f({ minRelevance: 0.5 }), ids);
    expect(and(w)[1]).toMatchObject({ OR: expect.arrayContaining([{ drivers: { some: { confidence: { gte: 0.5 } } } }]) });
  });

  it("ALL with an unknown slug is unsatisfiable; ANY ignores unknown slugs", () => {
    expect(and(buildNewsWhere(f({ drivers: ["max-verstappen", "nobody"], driverMode: "ALL" }), ids))).toContainEqual(IMPOSSIBLE);
    expect(and(buildNewsWhere(f({ drivers: ["max-verstappen", "nobody"] }), ids))[1]).toEqual({
      drivers: { some: { driverId: { in: ["V"] } } },
    });
    expect(and(buildNewsWhere(f({ drivers: ["nobody"] }), ids))).toContainEqual(IMPOSSIBLE);
  });

  it("excludes, categories, publishers, date range", () => {
    const w = buildNewsWhere(
      f({
        excludeDrivers: ["lando-norris"],
        excludeTeams: ["mercedes"],
        categories: ["TECHNICAL", "ANALYSIS"],
        excludeCategories: ["OTHER"],
        publishers: ["autosport-f1"],
        from: "2026-12-01T00:00:00Z",
        to: "2026-12-15T00:00:00Z",
      }),
      ids,
    );
    expect(and(w)).toEqual([
      { duplicateOfId: null },
      { drivers: { none: { driverId: { in: ["N"] } } } },
      { teams: { none: { teamId: { in: ["MER"] } } } },
      { category: { in: ["TECHNICAL", "ANALYSIS"] } },
      { category: { notIn: ["OTHER"] } },
      { sourceId: { in: ["SRC1"] } },
      { publishedAt: { gte: new Date("2026-12-01T00:00:00Z"), lte: new Date("2026-12-15T00:00:00Z") } },
    ]);
  });

  it("maps session types to conditions and ORs them", () => {
    expect(and(buildNewsWhere(f({ sessionTypes: ["QUALIFYING"] }), ids))[1]).toEqual({ category: "QUALIFYING" });
    expect(and(buildNewsWhere(f({ sessionTypes: ["QUALIFYING", "RACE"] }), ids))[1]).toEqual({
      OR: [SESSION_TYPE_WHERE.QUALIFYING, SESSION_TYPE_WHERE.RACE],
    });
  });

  it("q constrains to FTS ids; no FTS hits ⇒ empty", () => {
    expect(and(buildNewsWhere(f({ q: "floor upgrade" }), ids, { ftsIds: ["a1", "a2"] }))[1]).toEqual({ id: { in: ["a1", "a2"] } });
    expect(and(buildNewsWhere(f({ q: "floor upgrade" }), ids, { ftsIds: [] }))).toContainEqual(IMPOSSIBLE);
  });
});

describe("scoreRelevance", () => {
  const assoc = {
    drivers: [
      { driverId: "V", confidence: 0.9 },
      { driverId: "R", confidence: 0.5 },
    ],
    teams: [],
    meetings: [{ meetingId: "LV", confidence: 0.8 }],
    championships: [{ championshipId: "C1", confidence: 1 }],
  };
  it("ANY takes the best match, ALL the mean; averaged across categories", () => {
    expect(scoreRelevance(f({ drivers: ["max-verstappen", "george-russell"] }), ids, assoc)).toBe(0.9);
    expect(scoreRelevance(f({ drivers: ["max-verstappen", "george-russell"], driverMode: "ALL" }), ids, assoc)).toBe(0.7);
    expect(scoreRelevance(f({ drivers: ["max-verstappen"], meetings: ["f1-2025-las-vegas"] }), ids, assoc)).toBe(0.85);
  });
  it("blends FTS rank and returns null without filters", () => {
    expect(scoreRelevance(f({ drivers: ["max-verstappen"] }), ids, assoc, 0.5)).toBe(0.78);
    expect(scoreRelevance(f({}), ids, assoc)).toBeNull();
  });
});

describe("cursor", () => {
  it("round-trips and rejects garbage", () => {
    const c = { k: "r" as const, p: "2026-12-15T10:00:00.000Z", i: "abc" };
    expect(decodeCursor(encodeCursor(c))).toEqual(c);
    expect(decodeCursor(encodeCursor({ k: "o", o: 48 }))).toEqual({ k: "o", o: 48 });
    expect(decodeCursor("not-a-cursor")).toBeNull();
  });
});

describe("parseNewsFilterStrict", () => {
  it("parses the shared URL format", () => {
    const f = parseNewsFilterStrict(new URLSearchParams("c=F1,F2&drivers=max-verstappen,george-russell&driverMode=ALL&categories=TECHNICAL&minRelevance=0.5&sort=relevant"));
    expect(f).toMatchObject({ championships: ["F1", "F2"], drivers: ["max-verstappen", "george-russell"], driverMode: "ALL", categories: ["TECHNICAL"], minRelevance: 0.5, sort: "relevant" });
  });
  it("rejects invalid values", () => {
    for (const q of ["driverMode=SOMETIMES", "c=F9", "categories=GOSSIP", "from=yesterday", "minRelevance=2", "sort=random", "sessionTypes=FP9"]) {
      expect(() => parseNewsFilterStrict(new URLSearchParams(q)), q).toThrow();
    }
  });
});
