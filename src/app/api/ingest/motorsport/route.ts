import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { ApiError, handle, ok } from "@/server/api";
import { env } from "@/server/env";
import { runMotorsportSync, seedMotorsport } from "@/features/motorsport/server";
import { db } from "@/server/db";

export const maxDuration = 300;

const Body = z.object({
  seasons: z.array(z.number().int().min(1950).max(2100)).max(5).optional(),
  history: z.boolean().optional(),
  full: z.boolean().optional(),
  seedFixtures: z.boolean().optional(),
});

function authorised(req: Request): boolean {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const expected = env().INGEST_TOKEN;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** POST /api/ingest/motorsport  (Authorization: Bearer $INGEST_TOKEN)  body: { seasons?, history?, full?, seedFixtures? } */
export const POST = handle(async (req: Request) => {
  if (!authorised(req)) throw new ApiError("UNAUTHORIZED", "Invalid ingest token");
  const text = await req.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new ApiError("BAD_REQUEST", "Body must be JSON");
  }
  const body = Body.parse(json);
  const report = await runMotorsportSync({ seasons: body.seasons, history: body.history, full: body.full });
  if (body.seedFixtures) await seedMotorsport(db);
  revalidateTag("motorsport", "max");
  return ok(report);
});
