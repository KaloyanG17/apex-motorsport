import { ok, handle } from "@/server/api";
import { requireUser } from "@/server/auth";
import { NO_STORE, PreferencesUpdateSchema, getPreferences, readJson, updatePreferences } from "@/server/users";

/** GET /api/me/preferences */
export const GET = handle(async () => {
  const user = await requireUser();
  return ok(await getPreferences(user.id), undefined, NO_STORE);
});

/** PUT /api/me/preferences — partial update (omitted fields unchanged). */
export const PUT = handle(async (req: Request) => {
  const user = await requireUser();
  const patch = PreferencesUpdateSchema.parse(await readJson(req));
  return ok(await updatePreferences(user.id, patch), undefined, NO_STORE);
});
