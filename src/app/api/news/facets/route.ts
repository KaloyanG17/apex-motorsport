import { connection } from "next/server";
import { getNewsFacets } from "@/features/news/server";
import { handle, ok } from "@/server/api";

/**
 * GET /api/news/facets → ApiOk<NewsFacets>: drivers (photo, team colour, championship), teams (colour, logo),
 * meetings (season, circuit, location), publishers, championship & category counts — for the filter UI.
 */
export const GET = handle(async () => {
  await connection(); // request-time: reads the live DB (server-side cached 5 min)
  const data = await getNewsFacets();
  return ok(data, undefined, { headers: { "Cache-Control": "public, max-age=120, stale-while-revalidate=600" } });
});
