import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { handle, ok } from "@/server/api";
import { listRecentSessions } from "@/features/live/server";

const Query = z.object({ limit: z.coerce.number().int().min(1).max(60).default(20) });

/** GET /api/live/sessions?limit=20 → SessionSummary[] (started sessions, newest first). */
export const GET = handle(async (req: NextRequest) => {
  await connection();
  const { limit } = Query.parse({ limit: req.nextUrl.searchParams.get("limit") ?? undefined });
  const sessions = await listRecentSessions(limit);
  return ok(sessions, { total: sessions.length }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=120" } });
});
