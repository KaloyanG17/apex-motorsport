import { ok, handle } from "@/server/api";
import { requireUser } from "@/server/auth";
import { FollowInputSchema, NO_STORE, addFollow, listFollows, readJson, readOptionalJson, removeFollow } from "@/server/users";

/** GET /api/me/follows */
export const GET = handle(async () => {
  const user = await requireUser();
  const follows = await listFollows(user.id);
  return ok(follows, { total: follows.length }, NO_STORE);
});

/** POST /api/me/follows — { entityKind, entityId } (entity must exist; idempotent) */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const input = FollowInputSchema.parse(await readJson(req));
  return ok(await addFollow(user.id, input), undefined, { status: 201, ...NO_STORE });
});

/** DELETE /api/me/follows?entityKind=DRIVER&entityId=… (or JSON body) — idempotent */
export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const sp = new URL(req.url).searchParams;
  const raw = sp.has("entityKind") || sp.has("entityId") ? { entityKind: sp.get("entityKind"), entityId: sp.get("entityId") } : await readOptionalJson(req);
  const input = FollowInputSchema.parse(raw);
  return ok(await removeFollow(user.id, input), undefined, NO_STORE);
});
