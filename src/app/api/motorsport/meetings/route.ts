import { connection } from "next/server";
import { z } from "zod";
import { ChampionshipCodeSchema } from "@/contracts/common";
import { handle, ok } from "@/server/api";
import { getUpcomingMeetings, listMeetings } from "@/features/motorsport/server";
import { mergeProvenance } from "@/features/motorsport/server/mappers";
import { queryOf } from "../_query";

const Query = z.object({
  championship: ChampionshipCodeSchema.optional(),
  season: z.coerce.number().int().min(1950).max(2100).optional(),
  upcoming: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

/** GET /api/motorsport/meetings?championship=F1&season=2026  |  ?upcoming=true&limit=5[&championship=F2] */
export const GET = handle(async (req: Request) => {
  await connection();
  const q = Query.parse(queryOf(req));
  const data =
    q.upcoming === "true"
      ? await getUpcomingMeetings({ limit: q.limit, championship: q.championship })
      : await listMeetings({ championship: q.championship ?? "F1", season: q.season });
  return ok(data, { total: data.length, provenance: mergeProvenance(data.map((d) => d.provenance)) });
});
