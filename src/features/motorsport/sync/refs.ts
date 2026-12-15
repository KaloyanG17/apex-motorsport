/**
 * ExternalRef resolver: maps (provider, kind, externalId) ↔ internal cuid. Never put external ids
 * in internal ids. Has no "server-only" import so fixture seeding (plain tsx) can use it too.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import type { EntityKind } from "@/generated/prisma/enums";

export class RefResolver {
  private map = new Map<string, string>();
  constructor(
    private readonly db: PrismaClient,
    readonly provider: string,
  ) {}

  private k(kind: EntityKind, externalId: string) {
    return `${kind}\u0000${externalId}`;
  }

  async load() {
    const rows = await this.db.externalRef.findMany({ where: { provider: this.provider } });
    for (const r of rows) this.map.set(this.k(r.entityKind, r.externalId), r.entityId);
  }

  get(kind: EntityKind, externalId: string): string | null {
    return this.map.get(this.k(kind, externalId)) ?? null;
  }

  async link(kind: EntityKind, externalId: string, entityId: string) {
    if (this.map.get(this.k(kind, externalId)) === entityId) return;
    await this.db.externalRef.upsert({
      where: { provider_entityKind_externalId: { provider: this.provider, entityKind: kind, externalId } },
      update: { entityId },
      create: { provider: this.provider, entityKind: kind, externalId, entityId },
    });
    this.map.set(this.k(kind, externalId), entityId);
  }
}

/** Slug allocator backed by a pre-loaded set of existing slugs for a table. */
export class SlugSet {
  private set: Set<string>;
  constructor(existing: string[]) {
    this.set = new Set(existing);
  }
  has = (s: string) => this.set.has(s);
  add(s: string) {
    this.set.add(s);
  }
}
