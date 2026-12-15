import type { NextRequest } from "next/server";
import { PageInputSchema } from "@/contracts/common";
import { queryNews } from "@/features/news/server";
import { parseNewsFilterStrict } from "@/features/news/lib/strict-params";
import { handle, ok } from "@/server/api";

/**
 * GET /api/news?c=F1&drivers=max-verstappen,george-russell&driverMode=ALL&meetings=…&q=…&sort=recent|relevant
 *              &cursor=<opaque>&limit=1..100
 * Same keys as the shared serialiser (src/lib/url-state/news-filter.ts), validated STRICTLY with Zod (400 on bad values).
 * → ApiOk<NewsFeedPage>, meta { total, nextCursor }.
 */
export const GET = handle(async (req: NextRequest) => {
  const sp = req.nextUrl.searchParams;
  const filter = parseNewsFilterStrict(sp); // strict: invalid values → 400 BAD_REQUEST
  const page = PageInputSchema.parse({ cursor: sp.get("cursor") ?? undefined, limit: sp.get("limit") ?? undefined });
  const data = await queryNews(filter, page);
  return ok(data, { total: data.total, nextCursor: data.nextCursor }, { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } });
});
