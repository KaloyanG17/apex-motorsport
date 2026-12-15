/**
 * News ingestion CLI.
 *
 *   npx tsx --conditions=react-server src/features/news/sync/cli.ts            # seed sources + ingest
 *   npx tsx --conditions=react-server src/features/news/sync/cli.ts --reassociate [--days 60]
 *   npx tsx --conditions=react-server src/features/news/sync/cli.ts --stats
 *
 * `--conditions=react-server` makes "server-only" resolve to its empty module outside Next.
 * dotenv is loaded before importing server modules because @/server/db reads env at import.
 */
import "dotenv/config";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? "") : undefined;
}

async function stats() {
  const { db } = await import("@/server/db");
  const [articles, primaries, dups, drivers, teams, meetings, champs, sources] = await Promise.all([
    db.newsArticle.count(),
    db.newsArticle.count({ where: { duplicateOfId: null } }),
    db.newsArticle.count({ where: { duplicateOfId: { not: null } } }),
    db.articleDriver.count(),
    db.articleTeam.count(),
    db.articleMeeting.count(),
    db.articleChampionship.count(),
    db.newsSource.findMany({ select: { slug: true, lastError: true, _count: { select: { articles: true } } }, orderBy: { slug: "asc" } }),
  ]);
  console.log({ articles, primaries, duplicates: dups, driverLinks: drivers, teamLinks: teams, meetingLinks: meetings, championshipLinks: champs });
  for (const s of sources) console.log(`  ${s.slug.padEnd(20)} ${String(s._count.articles).padStart(4)} ${s.lastError ? `ERR ${s.lastError}` : ""}`);
  const dupSamples = await db.newsArticle.findMany({
    where: { duplicateOfId: { not: null } },
    take: 6,
    orderBy: { publishedAt: "desc" },
    select: { title: true, source: { select: { slug: true } }, duplicateOf: { select: { title: true, source: { select: { slug: true } } } } },
  });
  console.log("\nDuplicate samples:");
  for (const d of dupSamples) console.log(`  [${d.source.slug}] ${d.title}\n     ⇒ primary [${d.duplicateOf?.source.slug}] ${d.duplicateOf?.title}`);
  const assocSamples = await db.newsArticle.findMany({
    where: { duplicateOfId: null, OR: [{ drivers: { some: {} } }, { meetings: { some: {} } }] },
    take: 12,
    orderBy: { publishedAt: "desc" },
    select: {
      title: true,
      category: true,
      source: { select: { slug: true } },
      championships: { select: { confidence: true, championship: { select: { code: true } } } },
      drivers: { select: { confidence: true, isPrimary: true, driver: { select: { slug: true } } } },
      teams: { select: { confidence: true, team: { select: { slug: true } } } },
      meetings: { select: { confidence: true, meeting: { select: { slug: true } } } },
    },
  });
  console.log("\nAssociation samples:");
  for (const a of assocSamples) {
    console.log(`  [${a.source.slug}] (${a.category}) ${a.title}`);
    console.log(
      `     champs=${a.championships.map((c) => `${c.championship.code}:${c.confidence}`).join(",")} drivers=${a.drivers
        .map((d) => `${d.driver.slug}:${d.confidence}${d.isPrimary ? "*" : ""}`)
        .join(",")} teams=${a.teams.map((t) => `${t.team.slug}:${t.confidence}`).join(",")} meetings=${a.meetings
        .map((m) => `${m.meeting.slug}:${m.confidence}`)
        .join(",")}`,
    );
  }
}

async function main() {
  const { db } = await import("@/server/db");
  try {
    if (arg("stats") !== undefined) return await stats();
    if (arg("reassociate") !== undefined) {
      const { reassociateRecent } = await import("./associate");
      const days = Number(arg("days") ?? 60) || 60;
      console.log(await reassociateRecent({ days }));
      return;
    }
    const { runNewsIngestion } = await import("./ingest");
    const report = await runNewsIngestion();
    console.log(JSON.stringify(report, null, 2));
    await stats();
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
