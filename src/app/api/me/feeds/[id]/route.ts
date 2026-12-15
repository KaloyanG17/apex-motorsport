import { ok, handle } from "@/server/api";
import { requireUser } from "@/server/auth";
import { FeedUpdateSchema, NO_STORE, deleteFeed, readJson, updateFeed } from "@/server/users";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/me/feeds/:id — { name?, filter? } */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const input = FeedUpdateSchema.parse(await readJson(req));
  return ok(await updateFeed(user.id, id, input), undefined, NO_STORE);
});

/** DELETE /api/me/feeds/:id */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await deleteFeed(user.id, id);
  return ok({ id, deleted: true }, undefined, NO_STORE);
});
