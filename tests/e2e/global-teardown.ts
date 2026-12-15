/** Removes users created by E2E runs (email prefix qa-e2e-). Never touches other data. */
import "dotenv/config";
import { Client } from "pg";

export default async function globalTeardown() {
  const url = process.env.DATABASE_URL;
  if (!url) return;
  const c = new Client({ connectionString: url });
  try {
    await c.connect();
    const r = await c.query(`DELETE FROM "User" WHERE email LIKE 'qa-e2e-%@example.test'`);
    if (r.rowCount) console.log(`[QA] e2e teardown removed ${r.rowCount} test users`);
  } catch (e) {
    console.warn("[QA] e2e teardown skipped:", String(e));
  } finally {
    await c.end().catch(() => undefined);
  }
}
