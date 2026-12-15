/**
 * QA — News filter contract (src/contracts/news.ts) against the live dev DB.
 * Encodes the semantics; must be correct independent of the implementation.
 * Owner of the code under test: News agent (`@/features/news/server` → queryNews).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createQaSeason, ensureChampionship, qaPrefix, testDb } from "../helpers/db";
import { requireModule } from "../helpers/modules";
import { NewsFilterSchema, type NewsFeedPage, type NewsFilter, type NewsFilterInput } from "@/contracts/news";
import type { PageInput } from "@/contracts/common";

type NewsServer = { queryNews: (f: NewsFilter, p: PageInput) => Promise<NewsFeedPage> };

const db = testDb();
const P = qaPrefix("news");
const HOUR = 3_600_000;
const base = new Date(Date.now() - 10 * 24 * HOUR); // 10 days ago, stable within the run
const at = (hoursBefore: number) => new Date(base.getTime() - hoursBefore * HOUR);
const UNIQUE_WORD = `zqx${Math.random().toString(36).slice(2, 8)}`;

const slug = {
  ver: `${P}max-verstappen`,
  rus: `${P}george-russell`,
  ham: `${P}lewis-hamilton`,
  rbr: `${P}red-bull`,
  mer: `${P}mercedes`,
  lv: `${P}f1-las-vegas`,
  qat: `${P}f1-qatar`,
  srcA: `${P}src-a`,
  srcB: `${P}src-b`,
};

/** article key -> db id */
const A: Record<string, string> = {};
let seasonId = "";
let circuitId = "";
let news: NewsServer;

interface Spec {
  key: string;
  drivers: [keyof typeof slug, number][];
  teams?: (keyof typeof slug)[];
  meetings?: [keyof typeof slug, number][];
  src: "srcA" | "srcB";
  category: "RACE_REPORT" | "ANALYSIS" | "INTERVIEW" | "QUALIFYING" | "OTHER";
  champ: "F1" | "F2";
  hoursBefore: number;
  dupOf?: string;
  title?: string;
}

const SPECS: Spec[] = [
  { key: "A1", drivers: [["ver", 0.95]], teams: ["rbr"], meetings: [["lv", 0.95]], src: "srcA", category: "RACE_REPORT", champ: "F1", hoursBefore: 1 },
  { key: "A2", drivers: [["rus", 0.9]], teams: ["mer"], meetings: [["lv", 0.9]], src: "srcB", category: "ANALYSIS", champ: "F1", hoursBefore: 2 },
  { key: "A3", drivers: [["ver", 0.9], ["rus", 0.9]], teams: ["rbr", "mer"], meetings: [["lv", 0.9]], src: "srcA", category: "RACE_REPORT", champ: "F1", hoursBefore: 3 },
  { key: "A4", drivers: [["ver", 0.9]], src: "srcA", category: "INTERVIEW", champ: "F1", hoursBefore: 4, title: `Verstappen interview ${UNIQUE_WORD}` },
  { key: "A5", drivers: [["ver", 0.9]], meetings: [["qat", 0.9]], src: "srcB", category: "QUALIFYING", champ: "F1", hoursBefore: 5 },
  { key: "A6", drivers: [["ham", 0.9]], meetings: [["lv", 0.9]], src: "srcA", category: "OTHER", champ: "F1", hoursBefore: 6 },
  { key: "A7", drivers: [["ver", 0.9]], meetings: [["lv", 0.9]], src: "srcB", category: "RACE_REPORT", champ: "F2", hoursBefore: 7 },
  // duplicate of A1 — must NEVER be returned
  { key: "A8", drivers: [["ver", 0.95]], meetings: [["lv", 0.95]], src: "srcA", category: "RACE_REPORT", champ: "F1", hoursBefore: 1.5, dupOf: "A1" },
  // low-confidence associations — dropped by minRelevance >= 0.5
  { key: "A9", drivers: [["ver", 0.2]], meetings: [["lv", 0.2]], src: "srcB", category: "ANALYSIS", champ: "F1", hoursBefore: 8 },
];

const ids: Record<string, string> = {};

async function createArticle(s: Spec, publishedAt: Date) {
  const sourceId = s.src === "srcA" ? ids.srcA : ids.srcB;
  const champ = await ensureChampionship(s.champ);
  const art = await db.newsArticle.create({
    data: {
      sourceId,
      externalId: `${P}${s.key}`,
      url: `https://example.test/${P}${s.key}`,
      canonicalUrl: `https://example.test/${P}${s.key}`,
      dedupeKey: `${P}${s.dupOf ?? s.key}`,
      duplicateOfId: s.dupOf ? A[s.dupOf] : null,
      title: s.title ?? `QA fixture article ${s.key}`,
      excerpt: `QA fixture excerpt ${s.key}`,
      publishedAt,
      category: s.category,
      isFixture: true,
      championships: { create: [{ championshipId: champ.id, method: "SOURCE_METADATA", confidence: 1 }] },
      drivers: { create: s.drivers.map(([d, c], i) => ({ driverId: ids[d], method: "AUTO_ENTITY" as const, confidence: c, isPrimary: i === 0 })) },
      teams: { create: (s.teams ?? []).map((t) => ({ teamId: ids[t], method: "AUTO_ENTITY" as const, confidence: 0.9 })) },
      meetings: { create: (s.meetings ?? []).map(([m, c]) => ({ meetingId: ids[m], method: "AUTO_ENTITY" as const, confidence: c })) },
    },
  });
  A[s.key] = art.id;
  return art;
}

beforeAll(async () => {
  await ensureChampionship("F1");
  await ensureChampionship("F2");
  for (const [k, first, last] of [
    ["ver", "Max", "Verstappen"],
    ["rus", "George", "Russell"],
    ["ham", "Lewis", "Hamilton"],
  ] as const) {
    ids[k] = (await db.driver.create({ data: { slug: slug[k], firstName: first, lastName: `${last} QA`, isFixture: true, source: "qa" } })).id;
  }
  for (const [k, name] of [["rbr", "Red Bull QA"], ["mer", "Mercedes QA"]] as const) {
    ids[k] = (await db.team.create({ data: { slug: slug[k], name, isFixture: true, source: "qa" } })).id;
  }
  const season = await createQaSeason("F1");
  seasonId = season.id;
  circuitId = (await db.circuit.create({ data: { slug: `${P}circuit`, name: "QA Circuit", isFixture: true, source: "qa" } })).id;
  for (const [k, name, round] of [["lv", "Las Vegas Grand Prix", 1], ["qat", "Qatar Grand Prix", 2]] as const) {
    ids[k] = (
      await db.meeting.create({
        data: { slug: slug[k], seasonId, circuitId, round, name: `${name} QA`, startDate: base, endDate: base, isFixture: true, source: "qa" },
      })
    ).id;
  }
  for (const k of ["srcA", "srcB"] as const) {
    ids[k] = (await db.newsSource.create({ data: { slug: slug[k], name: `QA ${k}`, homepage: "https://example.test", kind: "MANUAL", enabled: false } })).id;
  }
  for (const s of SPECS) await createArticle(s, at(s.hoursBefore));

  news = await requireModule<NewsServer>("@/features/news/server", "News agent");
}, 60_000);

afterAll(async () => {
  const srcIds = [ids.srcA, ids.srcB].filter(Boolean);
  // duplicates first (self-relation), then the rest; join rows cascade
  await db.newsArticle.deleteMany({ where: { sourceId: { in: srcIds }, duplicateOfId: { not: null } } });
  await db.newsArticle.deleteMany({ where: { sourceId: { in: srcIds } } });
  await db.newsSource.deleteMany({ where: { slug: { startsWith: P } } });
  await db.meeting.deleteMany({ where: { slug: { startsWith: P } } });
  if (seasonId) await db.season.deleteMany({ where: { id: seasonId } });
  if (circuitId) await db.circuit.deleteMany({ where: { id: circuitId } });
  await db.driver.deleteMany({ where: { slug: { startsWith: P } } });
  await db.team.deleteMany({ where: { slug: { startsWith: P } } });
}, 60_000);

// ── helpers ──
const f = (input: NewsFilterInput): NewsFilter => NewsFilterSchema.parse(input);
const keysOf = (page: NewsFeedPage) => {
  const rev = new Map(Object.entries(A).map(([k, v]) => [v, k]));
  return page.items.map((i) => rev.get(i.id) ?? `foreign:${i.id}`);
};
async function run(input: NewsFilterInput, limit = 100) {
  return news.queryNews(f(input), { limit });
}
async function expectKeys(input: NewsFilterInput, expected: string[]) {
  const page = await run(input);
  expect(keysOf(page).sort(), JSON.stringify(input)).toEqual([...expected].sort());
  expect(page.total, `total for ${JSON.stringify(input)}`).toBe(expected.length);
  return page;
}

const D = (...k: (keyof typeof slug)[]) => k.map((x) => slug[x]);

describe("queryNews — within-category OR / ALL", () => {
  it("drivers ANY (default) returns articles tagged with at least one driver", async () => {
    await expectKeys({ drivers: D("ver", "rus") }, ["A1", "A2", "A3", "A4", "A5", "A7", "A9"]);
  });
  it("drivers ALL requires every selected driver", async () => {
    await expectKeys({ drivers: D("ver", "rus"), driverMode: "ALL" }, ["A3"]);
  });
  it("teams ANY vs ALL", async () => {
    await expectKeys({ teams: D("rbr", "mer") }, ["A1", "A2", "A3"]);
    await expectKeys({ teams: D("rbr", "mer"), teamMode: "ALL" }, ["A3"]);
  });
  it("meetings ANY vs ALL", async () => {
    await expectKeys({ meetings: D("lv", "qat") }, ["A1", "A2", "A3", "A5", "A6", "A7", "A9"]);
    await expectKeys({ meetings: D("lv", "qat"), meetingMode: "ALL" }, []);
  });
  it("championships are OR within the category", async () => {
    await expectKeys({ drivers: D("ver"), championships: ["F2"] }, ["A7"]);
    await expectKeys({ drivers: D("ver"), championships: ["F1", "F2"] }, ["A1", "A3", "A4", "A5", "A7", "A9"]);
  });
});

describe("queryNews — AND across categories", () => {
  it("drivers ANY + meeting", async () => {
    await expectKeys({ drivers: D("ver", "rus"), meetings: D("lv") }, ["A1", "A2", "A3", "A7", "A9"]);
  });
  it("SPEC EXAMPLE: (Verstappen OR Russell) AND Las Vegas AND F1", async () => {
    await expectKeys({ drivers: D("ver", "rus"), meetings: D("lv"), championships: ["F1"] }, ["A1", "A2", "A3", "A9"]);
  });
  it("SPEC EXAMPLE in ALL mode requires both drivers", async () => {
    await expectKeys({ drivers: D("ver", "rus"), driverMode: "ALL", meetings: D("lv"), championships: ["F1"] }, ["A3"]);
  });
  it("category + driver + championship", async () => {
    await expectKeys({ drivers: D("ver"), categories: ["RACE_REPORT"] }, ["A1", "A3", "A7"]);
    await expectKeys({ drivers: D("ver"), categories: ["RACE_REPORT"], championships: ["F1"] }, ["A1", "A3"]);
  });
  it("publishers filter", async () => {
    await expectKeys({ drivers: D("ver", "rus"), publishers: [slug.srcB] }, ["A2", "A5", "A7", "A9"]);
  });
  it("date range (from/to inclusive window)", async () => {
    await expectKeys(
      { drivers: D("ver", "rus"), from: at(2.5).toISOString(), to: at(0.5).toISOString() },
      ["A1", "A2"], // A8 (dup) is inside the window but must be hidden
    );
  });
});

describe("queryNews — excludes", () => {
  it("excludeDrivers removes any article associated with an excluded driver", async () => {
    await expectKeys({ drivers: D("ver"), excludeDrivers: D("rus") }, ["A1", "A4", "A5", "A7", "A9"]);
  });
  it("excludeDrivers works with only another category constraining", async () => {
    await expectKeys({ meetings: D("lv"), excludeDrivers: D("ver") }, ["A2", "A6"]);
  });
  it("excludeTeams", async () => {
    await expectKeys({ drivers: D("ver"), excludeTeams: D("mer") }, ["A1", "A4", "A5", "A7", "A9"]);
  });
  it("excludeCategories", async () => {
    await expectKeys({ drivers: D("ver"), excludeCategories: ["RACE_REPORT"] }, ["A4", "A5", "A9"]);
  });
});

describe("queryNews — relevance, duplicates, text", () => {
  it("minRelevance drops low-confidence associations", async () => {
    await expectKeys({ drivers: D("ver"), minRelevance: 0.5 }, ["A1", "A3", "A4", "A5", "A7"]);
    await expectKeys({ drivers: D("ver", "rus"), meetings: D("lv"), championships: ["F1"], minRelevance: 0.5 }, ["A1", "A2", "A3"]);
  });
  it("duplicates (duplicateOfId != null) are never returned", async () => {
    for (const input of [{ drivers: D("ver") }, { meetings: D("lv") }, { publishers: [slug.srcA] }] satisfies NewsFilterInput[]) {
      const page = await run(input);
      expect(page.items.map((i) => i.id)).not.toContain(A.A8);
    }
  });
  it("q full-text narrows results", async () => {
    await expectKeys({ drivers: D("ver"), q: UNIQUE_WORD }, ["A4"]);
  });
  it("sort=recent orders by publishedAt desc", async () => {
    const page = await run({ drivers: D("ver", "rus") });
    const times = page.items.map((i) => Date.parse(i.publishedAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
  it("echoes the parsed filter as appliedFilter", async () => {
    const input = { drivers: D("ver", "rus"), driverMode: "ALL" as const };
    const page = await run(input);
    expect(page.appliedFilter).toMatchObject(f(input));
  });
  it("ArticleCard shape: link-out url, publisher, provenance.isFixture for fixtures, excerpt <= 300", async () => {
    const page = await run({ drivers: D("ver") });
    expect(page.items.length).toBeGreaterThan(0);
    for (const c of page.items) {
      expect(c.url).toMatch(/^https?:\/\//);
      expect(c.publisher.slug.startsWith(P)).toBe(true);
      expect(c.provenance.isFixture).toBe(true);
      expect((c.excerpt ?? "").length).toBeLessThanOrEqual(300);
      expect(Array.isArray(c.tags)).toBe(true);
      expect(c.championships.length).toBeGreaterThan(0);
    }
  });
});

describe("queryNews — total + cursor pagination", () => {
  const input: NewsFilterInput = { drivers: D("ver", "rus") };
  const expected = ["A1", "A2", "A3", "A4", "A5", "A7", "A9"];

  it("pages of 2 visit every item exactly once, in the same order as one big page, with stable total", async () => {
    const full = await run(input, 100);
    const seen: string[] = [];
    let cursor: string | undefined;
    for (let guard = 0; guard < 20; guard++) {
      const page = await news.queryNews(f(input), { limit: 2, cursor });
      expect(page.total).toBe(expected.length);
      expect(page.items.length).toBeLessThanOrEqual(2);
      seen.push(...page.items.map((i) => i.id));
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toEqual(full.items.map((i) => i.id));
  });

  it("is stable when a newer article is inserted between page fetches (no repeats, no skips)", async () => {
    const first = await news.queryNews(f(input), { limit: 3 });
    expect(first.nextCursor).toBeTruthy();
    // a NEW article that is newer than everything — must not shift later pages
    await createArticle({ key: "A10", drivers: [["ver", 0.9]], src: "srcA", category: "OTHER", champ: "F1", hoursBefore: -1 }, at(-1));
    const seen = first.items.map((i) => i.id);
    let cursor: string | null = first.nextCursor;
    for (let guard = 0; cursor && guard < 20; guard++) {
      const page: NewsFeedPage = await news.queryNews(f(input), { limit: 3, cursor });
      seen.push(...page.items.map((i) => i.id));
      cursor = page.nextCursor;
    }
    expect(new Set(seen).size, "no item may repeat across pages").toBe(seen.length);
    for (const k of expected) expect(seen, `item ${k} must not be skipped`).toContain(A[k]);
  });
});
