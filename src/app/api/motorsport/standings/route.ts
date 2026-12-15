import { connection } from "next/server";
import { z } from "zod";
import { ChampionshipCodeSchema } from "@/contracts/common";
import { ApiError, handle, ok } from "@/server/api";
import { getCurrentSeason, getStandings } from "@/features/motorsport/server";
import { queryOf } from "../_query";

const Query = z.object({
  championship: ChampionshipCodeSchema.default("F1"),
  season: z.coerce.number().int().min(1950).max(2100).optional(),
  kind: z.enum(["DRIVER", "TEAM"]).default("DRIVER"),
  afterRound: z.coerce.number().int().min(1).max(40).optional(),
});

/** GET /api/motorsport/standings?championship=F1&season=2026&kind=DRIVER[&afterRound=12] — 404 when no real data (e.g. F2/F3). */
export const GET = handle(async (req: Request) => {
  await connection();
  const q = Query.parse(queryOf(req));
  const season = q.season ?? (await getCurrentSeason(q.championship));
  const table = await getStandings(q.championship, season, q.kind, q.afterRound);
  if (!table) {
    throw new ApiError(
      "NOT_FOUND",
      q.championship === "F1" ? `No standings synced for F1 ${season}` : `No licensed ${q.championship} results feed configured`,
    );
  }
  return ok(table, { provenance: table.provenance });
});
