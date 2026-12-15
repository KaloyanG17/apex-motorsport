import type { NextRequest } from "next/server";
import { z } from "zod";
import { handle, ok } from "@/server/api";
import { runSearch } from "./run-search";

const QuerySchema = z.object({
  q: z.string().max(200).default(""),
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

/**
 * GET /api/search?q=<text>&limit=<per-group, 1..20, default 5>
 * → ApiOk<SearchResponse> (see src/components/layout/search/types.ts). Groups: drivers, teams, races,
 *   circuits, championships (static), news. `degraded` lists sources that failed.
 */
export const GET = handle(async (req: NextRequest) => {
  const input = QuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const data = await runSearch(input.q, { perGroup: input.limit });
  return ok(data, { total: data.total }, { headers: { "Cache-Control": "private, max-age=30" } });
});
