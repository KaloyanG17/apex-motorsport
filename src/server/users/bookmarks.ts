import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { ApiError } from "@/server/api";

export const BookmarkInputSchema = z.object({ articleId: z.string().trim().min(1).max(64) }).strict();

export interface BookmarkDTO {
  articleId: string;
  createdAt: string;
  article: {
    id: string;
    title: string;
    url: string;
    imageUrl: string | null;
    publishedAt: string;
    publisher: { slug: string; name: string };
    isFixture: boolean;
  };
}

export async function listBookmarks(userId: string, limit = 200): Promise<BookmarkDTO[]> {
  const rows = await db.bookmark.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      articleId: true,
      createdAt: true,
      article: {
        select: {
          id: true,
          title: true,
          url: true,
          imageUrl: true,
          publishedAt: true,
          isFixture: true,
          source: { select: { slug: true, name: true } },
        },
      },
    },
  });
  return rows.map((r) => ({
    articleId: r.articleId,
    createdAt: r.createdAt.toISOString(),
    article: {
      id: r.article.id,
      title: r.article.title,
      url: r.article.url,
      imageUrl: r.article.imageUrl,
      publishedAt: r.article.publishedAt.toISOString(),
      publisher: r.article.source,
      isFixture: r.article.isFixture,
    },
  }));
}

/** Idempotent: bookmarking an already-bookmarked article succeeds. Returns whether a row was created. */
export async function addBookmark(userId: string, articleId: string): Promise<{ articleId: string; created: boolean }> {
  const article = await db.newsArticle.findUnique({ where: { id: articleId }, select: { id: true } });
  if (!article) throw new ApiError("NOT_FOUND", "Article not found");
  const res = await db.bookmark.createMany({ data: [{ userId, articleId }], skipDuplicates: true });
  return { articleId, created: res.count > 0 };
}

/** Idempotent: removing a non-existent bookmark succeeds with removed=false. */
export async function removeBookmark(userId: string, articleId: string): Promise<{ articleId: string; removed: boolean }> {
  const { count } = await db.bookmark.deleteMany({ where: { userId, articleId } });
  return { articleId, removed: count > 0 };
}
