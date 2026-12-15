import { ok, handle } from "@/server/api";
import { requireUser } from "@/server/auth";
import { FeedCreateSchema, NO_STORE, createFeed, listFeeds, readJson } from "@/server/users";

/** GET /api/me/feeds */
export const GET = handle(async () => {
  const user = await requireUser();
  const feeds = await listFeeds(user.id);
  return ok(feeds, { total: feeds.length }, NO_STORE);
});

/** POST /api/me/feeds — { name, filter: NewsFilterInput } */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const input = FeedCreateSchema.parse(await readJson(req));
  return ok(await createFeed(user.id, input), undefined, { status: 201, ...NO_STORE });
});
