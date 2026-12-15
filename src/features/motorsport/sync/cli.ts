/**
 * CLI for the motorsport sync.
 *
 *   npx tsx --conditions=react-server src/features/motorsport/sync/cli.ts [--seasons 2025,2026] [--no-history] [--full] [--seed]
 *
 * Why `--conditions=react-server`: server modules import "server-only", whose default export
 * throws outside a React Server environment. Under the `react-server` export condition the package
 * resolves to its empty module, so the same server code runs unchanged from Node/tsx.
 * dotenv is loaded BEFORE the sync module is imported because `@/server/db` reads env at import.
 */
import "dotenv/config";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const seasonsArg = arg("seasons");
  const seasons = seasonsArg
    ? seasonsArg
        .split(",")
        .map((s) => Number.parseInt(s.trim(), 10))
        .filter(Number.isFinite)
    : undefined;
  const { runMotorsportSync } = await import("./sync");
  const { db } = await import("@/server/db");
  try {
    const report = await runMotorsportSync({
      seasons,
      history: !process.argv.includes("--no-history"),
      full: process.argv.includes("--full"),
    });
    console.log(JSON.stringify(report, null, 2));
    if (process.argv.includes("--seed")) {
      const { seedMotorsport } = await import("./seed");
      await seedMotorsport(db);
      console.log("[motorsport] F2/F3 fixtures seeded");
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
