import "server-only";
import { z } from "zod";
import { ChampionshipCodeSchema, type ChampionshipCode } from "@/contracts/common";
import { db } from "@/server/db";

export const PreferencesUpdateSchema = z
  .object({
    championships: z.array(ChampionshipCodeSchema).max(3).transform((a) => [...new Set(a)]),
    notifyBreakingNews: z.boolean(),
    notifySessionStart: z.boolean(),
    notifyFollowedNews: z.boolean(),
  })
  .partial()
  .strict();
export type PreferencesUpdate = z.infer<typeof PreferencesUpdateSchema>;

export interface UserPreferencesDTO {
  championships: ChampionshipCode[];
  notifyBreakingNews: boolean;
  notifySessionStart: boolean;
  notifyFollowedNews: boolean;
  updatedAt: string | null;
}

const select = {
  championships: true,
  notifyBreakingNews: true,
  notifySessionStart: true,
  notifyFollowedNews: true,
  updatedAt: true,
} as const;

type Row = { championships: ChampionshipCode[]; notifyBreakingNews: boolean; notifySessionStart: boolean; notifyFollowedNews: boolean; updatedAt: Date };

function toDTO(row: Row | null): UserPreferencesDTO {
  return {
    championships: row?.championships ?? [],
    notifyBreakingNews: row?.notifyBreakingNews ?? false,
    notifySessionStart: row?.notifySessionStart ?? false,
    notifyFollowedNews: row?.notifyFollowedNews ?? false,
    updatedAt: row?.updatedAt.toISOString() ?? null,
  };
}

/** Returns stored preferences, or defaults (all off, no championships) if none saved yet. */
export async function getPreferences(userId: string): Promise<UserPreferencesDTO> {
  return toDTO(await db.userPreference.findUnique({ where: { userId }, select }));
}

export async function updatePreferences(userId: string, patch: PreferencesUpdate): Promise<UserPreferencesDTO> {
  const row = await db.userPreference.upsert({
    where: { userId },
    create: { userId, championships: patch.championships ?? [], ...patch },
    update: patch,
    select,
  });
  return toDTO(row);
}
