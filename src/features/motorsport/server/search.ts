import "server-only";
import type { ChampionshipCode, EntityRef } from "@/contracts/common";
import { db } from "@/server/db";
import { driverSummaryOf, entryInclude } from "./mappers";

interface Hit {
  kind: "driver" | "team" | "meeting" | "circuit";
  id: string;
  slug: string;
  label: string;
  score: number;
}

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Fuzzy entity search using pg_trgm (`%` operator → GIN trigram indexes from the news_fulltext
 * migration) plus prefix/word-prefix matching, ranked by similarity with a prefix bonus.
 */
export async function searchEntities(q: string, limit = 10): Promise<EntityRef[]> {
  const query = q.trim().slice(0, 80);
  if (query.length < 2) return [];
  const take = Math.min(Math.max(limit, 1), 50);
  const prefix = `${escapeLike(query)}%`;
  const wordPrefix = `% ${escapeLike(query)}%`;
  const hits = await db.$queryRaw<Hit[]>`
    SELECT * FROM (
      SELECT 'driver' AS kind, d.id, d.slug, (d."firstName" || ' ' || d."lastName") AS label,
        similarity((d."firstName" || ' ' || d."lastName"), ${query})
          + CASE WHEN (d."firstName" || ' ' || d."lastName") ILIKE ${prefix} OR (d."firstName" || ' ' || d."lastName") ILIKE ${wordPrefix} OR d.code ILIKE ${query} THEN 0.6 ELSE 0 END AS score
      FROM "Driver" d
      WHERE (d."firstName" || ' ' || d."lastName") % ${query}
         OR (d."firstName" || ' ' || d."lastName") ILIKE ${prefix}
         OR (d."firstName" || ' ' || d."lastName") ILIKE ${wordPrefix}
         OR d.code ILIKE ${query}
      UNION ALL
      SELECT 'team', t.id, t.slug, t.name,
        similarity(t.name, ${query}) + CASE WHEN t.name ILIKE ${prefix} OR t.name ILIKE ${wordPrefix} THEN 0.5 ELSE 0 END
      FROM "Team" t
      WHERE t.name % ${query} OR t.name ILIKE ${prefix} OR t.name ILIKE ${wordPrefix}
      UNION ALL
      SELECT 'meeting', m.id, m.slug, m.name || ' ' || s.year,
        similarity(m.name, ${query}) + CASE WHEN m.name ILIKE ${prefix} OR m.name ILIKE ${wordPrefix} THEN 0.4 ELSE 0 END
          + (s.year - 2000) * 0.001
      FROM "Meeting" m JOIN "Season" s ON s.id = m."seasonId"
      WHERE m.name % ${query} OR m.name ILIKE ${prefix} OR m.name ILIKE ${wordPrefix}
      UNION ALL
      SELECT 'circuit', c.id, c.slug, c.name,
        similarity(c.name, ${query}) + CASE WHEN c.name ILIKE ${prefix} OR c.name ILIKE ${wordPrefix} OR c.locality ILIKE ${prefix} THEN 0.4 ELSE 0 END
      FROM "Circuit" c
      WHERE c.name % ${query} OR c.name ILIKE ${prefix} OR c.name ILIKE ${wordPrefix} OR c.locality ILIKE ${prefix}
    ) x
    ORDER BY score DESC, label ASC
    LIMIT ${take}
  `;

  // Hydrate championship/colour/image for drivers, teams and meetings.
  const driverIds = hits.filter((h) => h.kind === "driver").map((h) => h.id);
  const teamIds = hits.filter((h) => h.kind === "team").map((h) => h.id);
  const meetingIds = hits.filter((h) => h.kind === "meeting").map((h) => h.id);
  const [drivers, teams, meetings] = await Promise.all([
    driverIds.length ? db.driver.findMany({ where: { id: { in: driverIds } }, include: { seasonEntries: { include: entryInclude } } }) : [],
    teamIds.length
      ? db.team.findMany({
          where: { id: { in: teamIds } },
          include: { seasonEntries: { include: { season: { include: { championship: true } } }, orderBy: { season: { year: "desc" } }, take: 1 } },
        })
      : [],
    meetingIds.length ? db.meeting.findMany({ where: { id: { in: meetingIds } }, include: { season: { include: { championship: true } } } }) : [],
  ]);
  const dMap = new Map(drivers.map((d) => [d.id, driverSummaryOf(d, d.seasonEntries)]));
  const tMap = new Map(teams.map((t) => [t.id, t.seasonEntries[0]]));
  const mMap = new Map(meetings.map((m) => [m.id, m.season.championship.code as ChampionshipCode]));

  return hits.map((h): EntityRef => {
    if (h.kind === "driver") {
      const d = dMap.get(h.id);
      return { kind: "driver", id: h.id, slug: h.slug, label: h.label, championship: d?.championship ?? undefined, color: d?.team?.primaryColor, imageUrl: d?.imageUrl ?? null };
    }
    if (h.kind === "team") {
      const e = tMap.get(h.id);
      return { kind: "team", id: h.id, slug: h.slug, label: h.label, championship: e?.season.championship.code, color: e?.primaryColor };
    }
    if (h.kind === "meeting") return { kind: "meeting", id: h.id, slug: h.slug, label: h.label, championship: mMap.get(h.id) };
    return { kind: "circuit", id: h.id, slug: h.slug, label: h.label };
  });
}
