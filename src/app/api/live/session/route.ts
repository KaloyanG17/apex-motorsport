import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { handle, ok } from "@/server/api";
import { getLatestSessionState, getSessionState } from "@/features/live/server";

const Query = z.object({ key: z.union([z.literal("latest"), z.string().regex(/^\d{1,7}$/)]).default("latest") });

/** GET /api/live/session?key=<session_key|latest> → LiveSessionState (+ `insights`). */
export const GET = handle(async (req: NextRequest) => {
  await connection();
  const { key } = Query.parse({ key: req.nextUrl.searchParams.get("key") ?? undefined });
  const state = key === "latest" ? await getLatestSessionState() : await getSessionState(key);
  const maxAge = state.mode === "LIVE" ? 2 : 30;
  return ok(state, { provenance: state.provenance }, { headers: { "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}` } });
});
