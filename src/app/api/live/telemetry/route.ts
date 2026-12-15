import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { ApiError, handle, ok } from "@/server/api";
import { getTelemetryLap } from "@/features/live/server";

const Query = z.object({
  session: z.string().regex(/^\d{1,7}$/),
  driver: z.coerce.number().int().min(1).max(99),
  lap: z.coerce.number().int().min(1).max(200).optional(),
});

/**
 * GET /api/live/telemetry?session=<key>&driver=<number>&lap=<n?> → TelemetryLap
 * Default lap = driver's fastest timed lap. Samples merge location (x,y,z) + car_data by timestamp.
 */
export const GET = handle(async (req: NextRequest) => {
  await connection();
  const sp = req.nextUrl.searchParams;
  const q = Query.parse({ session: sp.get("session") ?? undefined, driver: sp.get("driver") ?? undefined, lap: sp.get("lap") ?? undefined });
  const lap = await getTelemetryLap(q.session, q.driver, q.lap);
  if (!lap) throw new ApiError("NOT_FOUND", "No telemetry for that session / driver / lap");
  return ok(lap, { provenance: lap.provenance }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" } });
});
