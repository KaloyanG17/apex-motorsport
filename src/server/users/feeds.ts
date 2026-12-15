import "server-only";
import { z } from "zod";
import { NewsFilterSchema, type NewsFilter } from "@/contracts/news";
import { db } from "@/server/db";
import { ApiError } from "@/server/api";
import { logger } from "@/server/logger";
import { Prisma } from "@/generated/prisma/client";

export const MAX_FEEDS_PER_USER = 50;

const FeedName = z.string().trim().min(1, "Name is required").max(80, "Name must be at most 80 characters");

export const FeedCreateSchema = z.object({ name: FeedName, filter: NewsFilterSchema }).strict();
export const FeedUpdateSchema = z
  .object({ name: FeedName, filter: NewsFilterSchema })
  .partial()
  .strict()
  .refine((v) => v.name !== undefined || v.filter !== undefined, "Nothing to update");
export type FeedCreate = z.infer<typeof FeedCreateSchema>;
export type FeedUpdate = z.infer<typeof FeedUpdateSchema>;

export interface SavedFeedDTO {
  id: string;
  name: string;
  filter: NewsFilter;
  createdAt: string;
  updatedAt: string;
}

type Row = { id: string; name: string; filter: Prisma.JsonValue; createdAt: Date; updatedAt: Date };
const select = { id: true, name: true, filter: true, createdAt: true, updatedAt: true } as const;

function toDTO(row: Row): SavedFeedDTO {
  // JSON column is re-validated on read; defaults fill fields added to the contract later.
  const parsed = NewsFilterSchema.safeParse(row.filter ?? {});
  if (!parsed.success) logger.warn("saved feed has invalid filter; using defaults", { feedId: row.id });
  return {
    id: row.id,
    name: row.name,
    filter: parsed.success ? parsed.data : NewsFilterSchema.parse({}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function nameConflict(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    throw new ApiError("CONFLICT", "You already have a saved feed with that name");
  }
  throw e;
}

export async function listFeeds(userId: string): Promise<SavedFeedDTO[]> {
  const rows = await db.savedFeed.findMany({ where: { userId }, select, orderBy: { createdAt: "desc" } });
  return rows.map(toDTO);
}

export async function createFeed(userId: string, input: FeedCreate): Promise<SavedFeedDTO> {
  const count = await db.savedFeed.count({ where: { userId } });
  if (count >= MAX_FEEDS_PER_USER) throw new ApiError("BAD_REQUEST", `You can save at most ${MAX_FEEDS_PER_USER} feeds`);
  try {
    const row = await db.savedFeed.create({
      data: { userId, name: input.name, filter: input.filter as Prisma.InputJsonValue },
      select,
    });
    return toDTO(row);
  } catch (e) {
    nameConflict(e);
  }
}

export async function updateFeed(userId: string, id: string, input: FeedUpdate): Promise<SavedFeedDTO> {
  const existing = await db.savedFeed.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) throw new ApiError("NOT_FOUND", "Feed not found");
  try {
    const row = await db.savedFeed.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.filter !== undefined ? { filter: input.filter as Prisma.InputJsonValue } : {}),
      },
      select,
    });
    return toDTO(row);
  } catch (e) {
    nameConflict(e);
  }
}

export async function deleteFeed(userId: string, id: string): Promise<void> {
  const { count } = await db.savedFeed.deleteMany({ where: { id, userId } });
  if (count === 0) throw new ApiError("NOT_FOUND", "Feed not found");
}
