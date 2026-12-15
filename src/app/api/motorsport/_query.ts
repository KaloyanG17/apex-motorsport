import "server-only";
import { z } from "zod";
import { ChampionshipCodeSchema } from "@/contracts/common";

export const ChampSeasonQuery = z.object({
  championship: ChampionshipCodeSchema.default("F1"),
  season: z.coerce.number().int().min(1950).max(2100).optional(),
});

export function queryOf(req: Request): Record<string, string> {
  return Object.fromEntries(new URL(req.url).searchParams.entries());
}
