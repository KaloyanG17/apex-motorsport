/**
 * Idempotent motorsport seed (called by prisma/seed.ts with its own PrismaClient).
 * - Creates ONLY F2/F3 development fixtures (roster + calendar) — `isFixture=true`, `source="fixture"`.
 * - Never creates F1 data (F1 comes exclusively from `runMotorsportSync`), and never creates
 *   results, standings, statistics or biographies for any championship.
 * - No "server-only" import: runs under plain `tsx`.
 * Set SEED_FIXTURES=false to skip.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import type { ChampionshipCode } from "@/contracts/common";
import { fixtureTeamSlug, meetingSlug, slugify, uniqueSlug } from "../lib/slug";
import { FIXTURE_SEASON, FIXTURES, fixtureSessionStart } from "./fixtures";
import { RefResolver, SlugSet } from "./refs";

const SOURCE = "fixture";
const CHAMPIONSHIPS = {
  F2: { name: "FIA Formula 2 Championship", shortName: "Formula 2" },
  F3: { name: "FIA Formula 3 Championship", shortName: "Formula 3" },
} as const;

export async function seedMotorsport(db: PrismaClient): Promise<void> {
  if (process.env.SEED_FIXTURES === "false") {
    console.log("[seed:motorsport] SEED_FIXTURES=false — skipping F2/F3 fixtures");
    return;
  }
  const refs = new RefResolver(db, SOURCE);
  await refs.load();
  const meetingSlugs = new SlugSet((await db.meeting.findMany({ select: { slug: true } })).map((m) => m.slug));

  for (const code of ["F2", "F3"] as const satisfies readonly Exclude<ChampionshipCode, "F1">[]) {
    const fx = FIXTURES[code];
    const champ = await db.championship.upsert({
      where: { code },
      update: {},
      create: { code, ...CHAMPIONSHIPS[code] },
    });
    const season = await db.season.upsert({
      where: { championshipId_year: { championshipId: champ.id, year: FIXTURE_SEASON } },
      update: {},
      create: { championshipId: champ.id, year: FIXTURE_SEASON },
    });

    // ── teams, entries, drivers ──
    const keepEntries: string[] = [];
    for (const t of fx.teams) {
      const slug = fixtureTeamSlug(code, t.name);
      const team = await db.team.upsert({
        where: { slug },
        update: { name: t.name },
        create: { slug, name: t.name, isFixture: true, source: SOURCE },
      });
      await refs.link("TEAM", slug, team.id);
      const entry = await db.teamSeasonEntry.upsert({
        where: { teamId_seasonId: { teamId: team.id, seasonId: season.id } },
        update: { entryName: t.name, primaryColor: t.primary, secondaryColor: t.secondary },
        create: { teamId: team.id, seasonId: season.id, entryName: t.name, primaryColor: t.primary, secondaryColor: t.secondary },
      });
      for (const dr of t.drivers) {
        const dslug = slugify(`${dr.first} ${dr.last}`);
        // Same person may already exist as a REAL driver (e.g. F1 sync) — reuse without touching it.
        const driver =
          (await db.driver.findUnique({ where: { slug: dslug } })) ??
          (await db.driver.create({
            data: { slug: dslug, firstName: dr.first, lastName: dr.last, nationality: dr.nationality, isFixture: true, source: SOURCE },
          }));
        if (driver.isFixture) await refs.link("DRIVER", dslug, driver.id);
        const de = await db.driverSeasonEntry.upsert({
          where: { driverId_seasonId_teamEntryId: { driverId: driver.id, seasonId: season.id, teamEntryId: entry.id } },
          update: { carNumber: dr.number },
          create: { driverId: driver.id, seasonId: season.id, teamEntryId: entry.id, carNumber: dr.number },
        });
        keepEntries.push(de.id);
      }
    }
    // roster edits are reflected on re-run (fixture season only)
    await db.driverSeasonEntry.deleteMany({ where: { seasonId: season.id, id: { notIn: keepEntries } } });

    // ── calendar ──
    for (const m of fx.calendar) {
      const circuit =
        (await db.circuit.findUnique({ where: { slug: m.circuit.slug } })) ??
        (await db.circuit.create({
          data: { ...m.circuit, isFixture: true, source: SOURCE },
        }));
      const sessions = fx.sessions.map((s) => ({
        type: s.type,
        name: s.name,
        startsAt: new Date(fixtureSessionStart(m.raceDay, s.dayOffset, s.localTime, m.utcOffset)),
      }));
      const startDate = sessions[0]!.startsAt;
      const endDate = sessions[sessions.length - 1]!.startsAt;
      const data = {
        name: m.name,
        country: m.country,
        circuitId: circuit.id,
        startDate,
        endDate,
        isFixture: true,
        source: SOURCE,
      };
      const existing = await db.meeting.findUnique({ where: { seasonId_round: { seasonId: season.id, round: m.round } } });
      let meetingId: string;
      if (existing) {
        meetingId = (await db.meeting.update({ where: { id: existing.id }, data })).id;
      } else {
        const slug = uniqueSlug(meetingSlug(code, FIXTURE_SEASON, m.name), meetingSlugs.has, `r${m.round}`);
        meetingId = (await db.meeting.create({ data: { ...data, slug, seasonId: season.id, round: m.round } })).id;
        meetingSlugs.add(slug);
      }
      await refs.link("MEETING", `${code}-${FIXTURE_SEASON}-${m.round}`, meetingId);
      for (const s of sessions) {
        await db.session.upsert({
          where: { meetingId_type_name: { meetingId, type: s.type, name: s.name } },
          update: { startsAt: s.startsAt, source: SOURCE },
          create: { meetingId, type: s.type, name: s.name, startsAt: s.startsAt, status: "SCHEDULED", source: SOURCE },
        });
      }
    }
    // Rounds removed from the fixture calendar disappear on re-run (no results can hang off fixtures).
    await db.meeting.deleteMany({
      where: { seasonId: season.id, isFixture: true, round: { notIn: fx.calendar.map((m) => m.round) }, articles: { none: {} } },
    });
    console.log(`[seed:motorsport] ${code} ${FIXTURE_SEASON}: ${fx.teams.length} teams, ${keepEntries.length} drivers, ${fx.calendar.length} meetings (fixtures)`);
  }
}
