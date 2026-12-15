import { connection } from "next/server";
import { handle, ok } from "@/server/api";
import { cached } from "@/server/cache";
import { getLiveStatus } from "@/features/live/server";

/**
 * GET /api/live/status → { mode, sessionKey, sessionName, meetingName, startsAt }
 * Nav live indicator. Cached 20 s in-process + CDN (s-maxage=20).
 */
export const GET = handle(async () => {
  await connection();
  const status = await cached("live:status", 20, getLiveStatus);
  return ok(status, undefined, { headers: { "Cache-Control": "public, max-age=15, s-maxage=20, stale-while-revalidate=30" } });
});
