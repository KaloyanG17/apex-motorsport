import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { reassociateRecent, runNewsIngestion } from "@/features/news/server";
import { ApiError, handle, ok } from "@/server/api";
import { cache } from "@/server/cache";
import { env } from "@/server/env";

export const maxDuration = 300;

const BodySchema = z
  .object({
    /** re-run entity association for recent articles after ingesting (e.g. once driver/team data changed) */
    reassociate: z.boolean().default(false),
    days: z.number().int().min(1).max(365).default(60),
  })
  .default({ reassociate: false, days: 60 });

function authorised(req: Request): boolean {
  const header = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(header);
  if (!m) return false;
  const a = Buffer.from(m[1].trim());
  const b = Buffer.from(env().INGEST_TOKEN);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** POST /api/ingest/news — `Authorization: Bearer ${INGEST_TOKEN}`; optional JSON { reassociate?, days? }. */
export const POST = handle(async (req: Request) => {
  if (!authorised(req)) throw new ApiError("UNAUTHORIZED", "Missing or invalid ingest token");
  const text = await req.text();
  let json: unknown;
  try {
    json = text.trim() ? JSON.parse(text) : undefined;
  } catch {
    throw new ApiError("BAD_REQUEST", "Body must be JSON");
  }
  const body = BodySchema.parse(json);
  const report = await runNewsIngestion();
  const reassociation = body.reassociate ? await reassociateRecent({ days: body.days }) : null;
  await Promise.all([cache().del("news:home:v1"), cache().del("news:facets:v1")]);
  return ok({ ...report, reassociation }, undefined, { headers: { "Cache-Control": "no-store" } });
});
