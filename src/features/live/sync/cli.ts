/**
 * Live feature CLI — prebuild circuit layouts from OpenF1 location data into CircuitAsset.
 *
 * Run (from repo root):
 *   npx tsx --conditions=react-server src/features/live/sync/cli.ts layouts [--years=2025,2026] [--force]
 *
 * Why `--conditions=react-server`: every server module starts with `import "server-only"`, whose default
 * export throws outside React Server Components. Under the `react-server` export condition the package
 * resolves to an empty module, so the same server code runs unchanged in this Node script.
 * Env: loads `.env` (DATABASE_URL, OPENF1_BASE_URL) via dotenv before any server module is evaluated.
 * Budget: ~3 OpenF1 requests per circuit (+2 per season catalogue), throttled to ≤25 req/min ⇒ ~3–4 min for 26 circuits.
 */
import "dotenv/config";

async function main() {
  const [cmd = "layouts", ...rest] = process.argv.slice(2);
  const flags = new Map(rest.map((a) => a.replace(/^--/, "").split("=") as [string, string?]).map(([k, v]) => [k, v ?? "true"]));
  if (cmd !== "layouts") {
    console.error(`Unknown command "${cmd}". Usage: cli.ts layouts [--years=2025,2026] [--force]`);
    process.exit(2);
  }
  const year = new Date().getUTCFullYear();
  const years = (flags.get("years") ?? `${year - 1},${year}`).split(",").map(Number).filter(Number.isInteger);
  const { prebuildLayouts } = await import("../server/layout");
  const started = Date.now();
  const report = await prebuildLayouts({ years, force: flags.get("force") === "true", log: (m) => console.log(m) });
  const stored = report.built.filter((b) => b.stored).length;
  console.log("\n── Layout prebuild report ──");
  console.log(`seasons: ${years.join(", ")} · OpenF1 circuits: ${report.openf1Circuits}`);
  console.log(`built: ${report.built.length} · stored in CircuitAsset: ${stored} · failed: ${report.failed.length}`);
  if (report.failed.length) console.log("failed:", report.failed.map((f) => `${f.shortName} (${f.reason})`).join("; "));
  if (report.unmatchedDbCircuits.length) console.log("DB circuits without OpenF1 mapping:", report.unmatchedDbCircuits.join(", "));
  console.log(`took ${Math.round((Date.now() - started) / 1000)}s`);
  const { db } = await import("@/server/db");
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
