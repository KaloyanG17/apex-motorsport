// Local development PostgreSQL using real Postgres binaries shipped via npm (embedded-postgres).
// Usage: npm run db:start  (keeps running; Ctrl+C to stop)
// Production must use a managed PostgreSQL via DATABASE_URL instead.
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import path from "node:path";

const dataDir = path.resolve(".pgdata");
const port = Number(process.env.PGDEV_PORT ?? 54329);
const firstRun = !existsSync(path.join(dataDir, "PG_VERSION"));

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "apex",
  password: "apex_dev_only",
  port,
  persistent: true,
});

if (firstRun) await pg.initialise();
await pg.start();
if (firstRun) {
  await pg.createDatabase("apex");
  await pg.createDatabase("apex_test");
}
console.log(`[db-dev] PostgreSQL ready on postgresql://apex:apex_dev_only@localhost:${port}/apex`);

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
