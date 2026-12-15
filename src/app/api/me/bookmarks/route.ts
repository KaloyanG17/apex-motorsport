import { ok, handle } from "@/server/api";
import { requireUser } from "@/server/auth";
import { BookmarkInputSchema, NO_STORE, addBookmark, listBookmarks, readJson, readOptionalJson, removeBookmark } from "@/server/users";

/** GET /api/me/bookmarks — newest first, with basic article fields. */
export const GET = handle(async () => {
  const user = await requireUser();
  const items = await listBookmarks(user.id);
  return ok({ articleIds: items.map((b) => b.articleId), items }, { total: items.length }, NO_STORE);
});

/** POST /api/me/bookmarks — { articleId } (idempotent) */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { articleId } = BookmarkInputSchema.parse(await readJson(req));
  const res = await addBookmark(user.id, articleId);
  return ok(res, undefined, { status: res.created ? 201 : 200, ...NO_STORE });
});

/** DELETE /api/me/bookmarks?articleId=… (or JSON body { articleId }) — idempotent */
export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const q = new URL(req.url).searchParams.get("articleId");
  const { articleId } = BookmarkInputSchema.parse(q ? { articleId: q } : await readOptionalJson(req));
  return ok(await removeBookmark(user.id, articleId), undefined, NO_STORE);
});
