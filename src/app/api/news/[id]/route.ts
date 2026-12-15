import type { NextRequest } from "next/server";
import { getArticle } from "@/features/news/server";
import { ApiError, handle, ok } from "@/server/api";

/** GET /api/news/:id → ApiOk<ArticleDetail> (ArticleCard + related + alsoReportedBy + duplicateOf). */
export const GET = handle(async (_req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const article = await getArticle(id);
  if (!article) throw new ApiError("NOT_FOUND", "Article not found");
  return ok(article, { provenance: article.provenance }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
});
