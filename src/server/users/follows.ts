import "server-only";
import { z } from "zod";
import type { ChampionshipCode } from "@/contracts/common";
import { db } from "@/server/db";
import { ApiError } from "@/server/api";
import { EntityKind } from "@/generated/prisma/enums";

export const ENTITY_KINDS = Object.values(EntityKind) as [EntityKind, ...EntityKind[]];
export const EntityKindSchema = z.enum(ENTITY_KINDS);

export const FollowInputSchema = z
  .object({
    entityKind: EntityKindSchema,
    /** Internal id. For DRIVER/TEAM/CIRCUIT/MEETING a slug is also accepted; for CHAMPIONSHIP the code (F1/F2/F3). */
    entityId: z.string().trim().min(1).max(128),
  })
  .strict();
export type FollowInput = z.infer<typeof FollowInputSchema>;

export const MAX_FOLLOWS_PER_USER = 500;

export interface FollowDTO {
  id: string;
  entityKind: EntityKind;
  entityId: string;
  /** null when the followed entity no longer exists */
  entity: { slug: string | null; label: string; championship: ChampionshipCode | null } | null;
  createdAt: string;
}

type Resolved = { id: string; slug: string | null; label: string; championship: ChampionshipCode | null };

/** Resolves an id (or slug/code alias) to the canonical entity, or null if it doesn't exist. */
async function resolveOne(kind: EntityKind, ref: string): Promise<Resolved | null> {
  const [r] = await resolveMany(kind, [ref], true);
  return r ?? null;
}

async function resolveMany(kind: EntityKind, refs: string[], allowAlias = false): Promise<Resolved[]> {
  if (refs.length === 0) return [];
  switch (kind) {
    case "DRIVER": {
      const rows = await db.driver.findMany({
        where: allowAlias ? { OR: [{ id: { in: refs } }, { slug: { in: refs } }] } : { id: { in: refs } },
        select: { id: true, slug: true, firstName: true, lastName: true },
      });
      return rows.map((d) => ({ id: d.id, slug: d.slug, label: `${d.firstName} ${d.lastName}`, championship: null }));
    }
    case "TEAM": {
      const rows = await db.team.findMany({
        where: allowAlias ? { OR: [{ id: { in: refs } }, { slug: { in: refs } }] } : { id: { in: refs } },
        select: { id: true, slug: true, name: true },
      });
      return rows.map((t) => ({ id: t.id, slug: t.slug, label: t.name, championship: null }));
    }
    case "CIRCUIT": {
      const rows = await db.circuit.findMany({
        where: allowAlias ? { OR: [{ id: { in: refs } }, { slug: { in: refs } }] } : { id: { in: refs } },
        select: { id: true, slug: true, name: true },
      });
      return rows.map((c) => ({ id: c.id, slug: c.slug, label: c.name, championship: null }));
    }
    case "MEETING": {
      const rows = await db.meeting.findMany({
        where: allowAlias ? { OR: [{ id: { in: refs } }, { slug: { in: refs } }] } : { id: { in: refs } },
        select: { id: true, slug: true, name: true, season: { select: { year: true, championship: { select: { code: true } } } } },
      });
      return rows.map((m) => ({ id: m.id, slug: m.slug, label: `${m.season.year} ${m.name}`, championship: m.season.championship.code }));
    }
    case "SESSION": {
      const rows = await db.session.findMany({
        where: { id: { in: refs } },
        select: { id: true, name: true, meeting: { select: { slug: true, name: true, season: { select: { year: true, championship: { select: { code: true } } } } } } },
      });
      return rows.map((s) => ({
        id: s.id,
        slug: s.meeting.slug,
        label: `${s.meeting.season.year} ${s.meeting.name} — ${s.name}`,
        championship: s.meeting.season.championship.code,
      }));
    }
    case "SEASON": {
      const rows = await db.season.findMany({ where: { id: { in: refs } }, select: { id: true, year: true, championship: { select: { code: true } } } });
      return rows.map((s) => ({ id: s.id, slug: null, label: `${s.championship.code} ${s.year}`, championship: s.championship.code }));
    }
    case "CHAMPIONSHIP": {
      const codes = refs.filter((r): r is ChampionshipCode => r === "F1" || r === "F2" || r === "F3");
      const rows = await db.championship.findMany({
        where: allowAlias && codes.length ? { OR: [{ id: { in: refs } }, { code: { in: codes } }] } : { id: { in: refs } },
        select: { id: true, code: true, name: true },
      });
      return rows.map((c) => ({ id: c.id, slug: c.code.toLowerCase(), label: c.name, championship: c.code }));
    }
  }
}

export async function listFollows(userId: string): Promise<FollowDTO[]> {
  const rows = await db.follow.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  const byKind = new Map<EntityKind, string[]>();
  for (const r of rows) byKind.set(r.entityKind, [...(byKind.get(r.entityKind) ?? []), r.entityId]);
  const resolved = new Map<string, Resolved>();
  await Promise.all(
    [...byKind].map(async ([kind, ids]) => {
      for (const e of await resolveMany(kind, ids)) resolved.set(`${kind}:${e.id}`, e);
    }),
  );
  return rows.map((r) => {
    const e = resolved.get(`${r.entityKind}:${r.entityId}`);
    return {
      id: r.id,
      entityKind: r.entityKind,
      entityId: r.entityId,
      entity: e ? { slug: e.slug, label: e.label, championship: e.championship } : null,
      createdAt: r.createdAt.toISOString(),
    };
  });
}

/** Validates the entity exists, then follows it (idempotent). entityId is normalised to the internal id. */
export async function addFollow(userId: string, input: FollowInput): Promise<FollowDTO> {
  const entity = await resolveOne(input.entityKind, input.entityId);
  if (!entity) throw new ApiError("NOT_FOUND", `${input.entityKind.toLowerCase()} not found`);
  const existing = await db.follow.findUnique({
    where: { userId_entityKind_entityId: { userId, entityKind: input.entityKind, entityId: entity.id } },
  });
  const row =
    existing ??
    (await (async () => {
      const count = await db.follow.count({ where: { userId } });
      if (count >= MAX_FOLLOWS_PER_USER) throw new ApiError("BAD_REQUEST", `You can follow at most ${MAX_FOLLOWS_PER_USER} items`);
      return db.follow.upsert({
        where: { userId_entityKind_entityId: { userId, entityKind: input.entityKind, entityId: entity.id } },
        create: { userId, entityKind: input.entityKind, entityId: entity.id },
        update: {},
      });
    })());
  return {
    id: row.id,
    entityKind: row.entityKind,
    entityId: row.entityId,
    entity: { slug: entity.slug, label: entity.label, championship: entity.championship },
    createdAt: row.createdAt.toISOString(),
  };
}

/** Idempotent unfollow. Accepts the same id/slug/code aliases as addFollow. */
export async function removeFollow(userId: string, input: FollowInput): Promise<{ removed: boolean }> {
  const entity = await resolveOne(input.entityKind, input.entityId);
  const ids = [...new Set([input.entityId, ...(entity ? [entity.id] : [])])];
  const { count } = await db.follow.deleteMany({ where: { userId, entityKind: input.entityKind, entityId: { in: ids } } });
  return { removed: count > 0 };
}
