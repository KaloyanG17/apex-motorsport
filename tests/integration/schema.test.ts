/**
 * QA — DB invariants of prisma/schema.prisma + migrations (owner: Backend agent / Lead for FTS migration).
 * Every row created here is prefixed and deleted in afterAll.
 */
import { afterAll, describe, expect, it } from "vitest";
import { createQaSeason, isUniqueViolation, qaPrefix, testDb } from "../helpers/db";

const db = testDb();
const P = qaPrefix("schema");
const cleanup: (() => Promise<unknown>)[] = [];
let srcId: string | null = null;

afterAll(async () => {
  for (const fn of cleanup.reverse()) {
    try {
      await fn();
    } catch (e) {
      console.warn("[QA cleanup]", String(e));
    }
  }
  // belt and braces (users first: bookmarks cascade, then articles)
  await db.user.deleteMany({ where: { email: { startsWith: P } } });
  if (srcId) {
    await db.newsArticle.deleteMany({ where: { sourceId: srcId } });
    await db.newsSource.deleteMany({ where: { id: srcId } });
  }
  await db.externalRef.deleteMany({ where: { provider: { startsWith: P } } });
}, 60_000);

async function expectUnique(p: Promise<unknown>) {
  let err: unknown = null;
  try {
    await p;
  } catch (e) {
    err = e;
  }
  expect(isUniqueViolation(err), `expected P2002 unique violation, got: ${String(err)}`).toBe(true);
}

async function makeUser(tag: string) {
  const u = await db.user.create({ data: { email: `${P}${tag}@example.test`, passwordHash: "x" } });
  cleanup.push(() => db.user.deleteMany({ where: { id: u.id } }));
  return u;
}

async function makeArticle(tag: string, title = `QA ${tag}`, excerpt: string | null = null) {
  const src = await db.newsSource.upsert({
    where: { slug: `${P}src` },
    update: {},
    create: { slug: `${P}src`, name: "QA source", homepage: "https://example.test", kind: "MANUAL", enabled: false },
  });
  srcId = src.id;
  return db.newsArticle.create({
    data: {
      sourceId: src.id,
      externalId: `${P}${tag}`,
      url: `https://example.test/${P}${tag}`,
      canonicalUrl: `https://example.test/${P}${tag}`,
      dedupeKey: `${P}${tag}`,
      title,
      excerpt,
      publishedAt: new Date(),
      isFixture: true,
    },
  });
}

describe("motorsport history", () => {
  it("a driver changing teams across seasons keeps both DriverSeasonEntry rows", async () => {
    const s1 = await createQaSeason("F1");
    const s2 = await createQaSeason("F1");
    const fx = { isFixture: true, source: "qa" };
    const driver = await db.driver.create({ data: { slug: `${P}driver`, firstName: "QA", lastName: "Driver", ...fx } });
    const tA = await db.team.create({ data: { slug: `${P}team-a`, name: "QA Team A", ...fx } });
    const tB = await db.team.create({ data: { slug: `${P}team-b`, name: "QA Team B", ...fx } });
    cleanup.push(async () => {
      await db.driverSeasonEntry.deleteMany({ where: { driverId: driver.id } });
      await db.teamSeasonEntry.deleteMany({ where: { teamId: { in: [tA.id, tB.id] } } });
      await db.driver.deleteMany({ where: { id: driver.id } });
      await db.team.deleteMany({ where: { id: { in: [tA.id, tB.id] } } });
      await db.season.deleteMany({ where: { id: { in: [s1.id, s2.id] } } });
    });

    const eA1 = await db.teamSeasonEntry.create({ data: { teamId: tA.id, seasonId: s1.id, entryName: "QA A", primaryColor: "#111111" } });
    const eB2 = await db.teamSeasonEntry.create({ data: { teamId: tB.id, seasonId: s2.id, entryName: "QA B", primaryColor: "#222222" } });
    const eA2 = await db.teamSeasonEntry.create({ data: { teamId: tA.id, seasonId: s2.id, entryName: "QA A (renamed)", primaryColor: "#333333" } });

    await db.driverSeasonEntry.create({ data: { driverId: driver.id, seasonId: s1.id, teamEntryId: eA1.id, carNumber: 1 } });
    await db.driverSeasonEntry.create({ data: { driverId: driver.id, seasonId: s2.id, teamEntryId: eB2.id, carNumber: 1 } });
    // mid-season move within s2 is a second row in the same season
    await db.driverSeasonEntry.create({ data: { driverId: driver.id, seasonId: s2.id, teamEntryId: eA2.id, carNumber: 7 } });

    const rows = await db.driverSeasonEntry.findMany({ where: { driverId: driver.id }, include: { teamEntry: true } });
    expect(rows).toHaveLength(3);
    expect(new Set(rows.map((r) => r.teamEntry.teamId))).toEqual(new Set([tA.id, tB.id]));
    // team colour/name history is per season, Team row is not overwritten
    expect((await db.team.findUnique({ where: { id: tA.id } }))!.name).toBe("QA Team A");

    // same (driver, season, teamEntry) twice is rejected
    await expectUnique(db.driverSeasonEntry.create({ data: { driverId: driver.id, seasonId: s1.id, teamEntryId: eA1.id } }));
  });
});

describe("provenance", () => {
  it("ExternalRef is unique on (provider, entityKind, externalId)", async () => {
    const provider = `${P}prov`;
    await db.externalRef.create({ data: { provider, entityKind: "DRIVER", externalId: "44", entityId: "x1" } });
    await expectUnique(db.externalRef.create({ data: { provider, entityKind: "DRIVER", externalId: "44", entityId: "x2" } }));
    // same externalId for a different kind or provider is fine
    await db.externalRef.create({ data: { provider, entityKind: "TEAM", externalId: "44", entityId: "x3" } });
    await db.externalRef.create({ data: { provider: `${provider}-2`, entityKind: "DRIVER", externalId: "44", entityId: "x4" } });
    expect(await db.externalRef.count({ where: { provider: { startsWith: provider } } })).toBe(3);
  });
});

describe("user data", () => {
  it("SavedFeed is unique per (user, name), but names may repeat across users", async () => {
    const u1 = await makeUser("feed1");
    const u2 = await makeUser("feed2");
    await db.savedFeed.create({ data: { userId: u1.id, name: "My feed", filter: {} } });
    await expectUnique(db.savedFeed.create({ data: { userId: u1.id, name: "My feed", filter: {} } }));
    await db.savedFeed.create({ data: { userId: u2.id, name: "My feed", filter: {} } });
  });

  it("Bookmark is unique per (user, article)", async () => {
    const u = await makeUser("bm");
    const a = await makeArticle("bm");
    await db.bookmark.create({ data: { userId: u.id, articleId: a.id } });
    await expectUnique(db.bookmark.create({ data: { userId: u.id, articleId: a.id } }));
  });

  it("deleting a user cascades to sessions, preferences, feeds, bookmarks, follows", async () => {
    const u = await makeUser("cascade");
    const a = await makeArticle("cascade");
    await db.authSession.create({ data: { userId: u.id, expiresAt: new Date(Date.now() + 3600_000) } });
    await db.userPreference.create({ data: { userId: u.id, championships: ["F1"] } });
    await db.savedFeed.create({ data: { userId: u.id, name: "x", filter: {} } });
    await db.bookmark.create({ data: { userId: u.id, articleId: a.id } });
    await db.follow.create({ data: { userId: u.id, entityKind: "DRIVER", entityId: "any" } });

    await db.user.delete({ where: { id: u.id } });

    const where = { userId: u.id };
    expect(await db.authSession.count({ where })).toBe(0);
    expect(await db.userPreference.count({ where })).toBe(0);
    expect(await db.savedFeed.count({ where })).toBe(0);
    expect(await db.bookmark.count({ where })).toBe(0);
    expect(await db.follow.count({ where })).toBe(0);
    // the article survives
    expect(await db.newsArticle.count({ where: { id: a.id } })).toBe(1);
  });
});

describe("full-text search trigger", () => {
  const word = `fts${Math.random().toString(36).slice(2, 8)}`;

  async function match(q: string, id: string) {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM "NewsArticle"
      WHERE id = ${id} AND "searchVector" @@ websearch_to_tsquery('english', ${q})`;
    return rows.length === 1;
  }

  it("populates searchVector on insert (title + excerpt)", async () => {
    const a = await makeArticle("fts1", `Verstappen dominates ${word} sprint`, "Red Bull qualifying pace analysed");
    const [{ has }] = await db.$queryRaw<{ has: boolean }[]>`SELECT "searchVector" IS NOT NULL AS has FROM "NewsArticle" WHERE id = ${a.id}`;
    expect(has).toBe(true);
    expect(await match(word, a.id)).toBe(true);
    expect(await match("qualifying", a.id)).toBe(true); // excerpt is indexed
    expect(await match(`${word} -verstappen`, a.id)).toBe(false); // websearch negation
  });

  it("updates searchVector when the title changes", async () => {
    const a = await makeArticle("fts2", `Original ${word}x headline`);
    expect(await match(`${word}x`, a.id)).toBe(true);
    await db.newsArticle.update({ where: { id: a.id }, data: { title: `Replaced ${word}y headline` } });
    expect(await match(`${word}x`, a.id)).toBe(false);
    expect(await match(`${word}y`, a.id)).toBe(true);
  });
});
