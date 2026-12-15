import { connection } from "next/server";
import { handle, ok } from "@/server/api";
import { cache } from "@/server/cache";
import { enforceStatusFreshness, getLiveStatus, type LiveStatus } from "@/features/live/server";

const KEY = "live:status";

/**
 * GET /api/live/status → { mode, sessionKey, sessionName, meetingName, startsAt, dataAsOf }
 * Nav live indicator. In-process cache: 20 s when not LIVE; when LIVE ≤10 s AND never beyond
 * dataAsOf + 60 s. The 60 s freshness rule is re-checked on every read, so LIVE can't outlive the data.
 * HTTP cache: 5 s while LIVE, 20 s otherwise.
 */
export const GET = handle(async () => {
  await connection();
  const c = cache();
  let status = await c.get<LiveStatus>(KEY);
  if (!status) {
    status = await getLiveStatus();
    let ttl = 20;
    if (status.mode === "LIVE") {
      const asOf = status.dataAsOf ? Date.parse(status.dataAsOf) : Date.now() - 60_000;
      ttl = Math.max(1, Math.min(10, Math.floor((asOf + 60_000 - Date.now()) / 1000)));
    }
    await c.set(KEY, status, ttl);
  }
  status = enforceStatusFreshness(status);
  const cc = status.mode === "LIVE" ? "public, max-age=5, s-maxage=5" : "public, max-age=15, s-maxage=20, stale-while-revalidate=30";
  return ok(status, undefined, { headers: { "Cache-Control": cc } });
});
