import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { handle, ok } from "@/server/api";
import { getSessionDrivers } from "@/features/live/server";

const Query = z.object({ session: z.union([z.literal("latest"), z.string().regex(/^\d{1,7}$/)]) });

/** GET /api/live/drivers?session=<key> → SessionDriver[] (picker for telemetry). */
export const GET = handle(async (req: NextRequest) => {
  await connection();
  const { session } = Query.parse({ session: req.nextUrl.searchParams.get("session") ?? undefined });
  const drivers = await getSessionDrivers(session);
  return ok(drivers, { total: drivers.length }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=600" } });
});
