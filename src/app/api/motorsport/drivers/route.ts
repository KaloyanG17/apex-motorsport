import { connection } from "next/server";
import { handle, ok } from "@/server/api";
import { listDrivers } from "@/features/motorsport/server";
import { mergeProvenance } from "@/features/motorsport/server/mappers";
import { ChampSeasonQuery, queryOf } from "../_query";

/** GET /api/motorsport/drivers?championship=F1&season=2026 */
export const GET = handle(async (req: Request) => {
  await connection();
  const q = ChampSeasonQuery.parse(queryOf(req));
  const data = await listDrivers(q);
  return ok(data, { total: data.length, provenance: mergeProvenance(data.map((d) => d.provenance)) });
});
