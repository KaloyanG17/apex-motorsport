import "server-only";
import type { ChampionshipCode } from "@/contracts/common";
import type { ArticleCard, ArticleTag, NewsCategory } from "@/contracts/news";
import type { Prisma } from "@/generated/prisma/client";

const latestSeason = { orderBy: { season: { year: "desc" as const } }, take: 1 } as const;

export const ARTICLE_CARD_INCLUDE = {
  source: { select: { slug: true, name: true, homepage: true } },
  championships: { select: { confidence: true, championshipId: true, championship: { select: { code: true } } } },
  drivers: {
    select: {
      driverId: true,
      confidence: true,
      isPrimary: true,
      method: true,
      driver: {
        select: {
          id: true,
          slug: true,
          firstName: true,
          lastName: true,
          imageUrl: true,
          seasonEntries: {
            ...latestSeason,
            select: { season: { select: { championship: { select: { code: true } } } }, teamEntry: { select: { primaryColor: true } } },
          },
        },
      },
    },
  },
  teams: {
    select: {
      teamId: true,
      confidence: true,
      isPrimary: true,
      method: true,
      team: {
        select: {
          id: true,
          slug: true,
          name: true,
          logoUrl: true,
          seasonEntries: { ...latestSeason, select: { primaryColor: true, season: { select: { championship: { select: { code: true } } } } } },
        },
      },
    },
  },
  meetings: {
    select: {
      meetingId: true,
      confidence: true,
      method: true,
      meeting: { select: { id: true, slug: true, name: true, season: { select: { year: true, championship: { select: { code: true } } } } } },
    },
  },
} satisfies Prisma.NewsArticleInclude;

export type ArticleWithCard = Prisma.NewsArticleGetPayload<{ include: typeof ARTICLE_CARD_INCLUDE }>;

const CHAMP_ORDER: ChampionshipCode[] = ["F1", "F2", "F3"];

export function toArticleCard(a: ArticleWithCard, relevance: number | null = null): ArticleCard {
  const tags: ArticleTag[] = [
    ...a.drivers.map((d) => ({
      kind: "driver" as const,
      id: d.driver.id,
      slug: d.driver.slug,
      label: `${d.driver.firstName} ${d.driver.lastName}`,
      championship: d.driver.seasonEntries[0]?.season.championship.code as ChampionshipCode | undefined,
      color: d.driver.seasonEntries[0]?.teamEntry.primaryColor,
      imageUrl: d.driver.imageUrl,
      confidence: d.confidence,
      isPrimary: d.isPrimary,
      method: d.method,
    })),
    ...a.teams.map((t) => ({
      kind: "team" as const,
      id: t.team.id,
      slug: t.team.slug,
      label: t.team.name,
      championship: t.team.seasonEntries[0]?.season.championship.code as ChampionshipCode | undefined,
      color: t.team.seasonEntries[0]?.primaryColor,
      imageUrl: t.team.logoUrl,
      confidence: t.confidence,
      isPrimary: t.isPrimary,
      method: t.method,
    })),
    ...a.meetings.map((m) => ({
      kind: "meeting" as const,
      id: m.meeting.id,
      slug: m.meeting.slug,
      label: `${m.meeting.name} ${m.meeting.season.year}`,
      championship: m.meeting.season.championship.code as ChampionshipCode,
      confidence: m.confidence,
      isPrimary: m.confidence >= 0.8,
      method: m.method,
    })),
  ].sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary) || y.confidence - x.confidence);

  const championships = a.championships
    .filter((c) => c.confidence >= 0.7)
    .map((c) => c.championship.code as ChampionshipCode)
    .sort((x, y) => CHAMP_ORDER.indexOf(x) - CHAMP_ORDER.indexOf(y));

  return {
    id: a.id,
    title: a.title,
    excerpt: a.excerpt,
    url: a.url,
    imageUrl: a.imageUrl,
    publisher: { slug: a.source.slug, name: a.source.name, homepage: a.source.homepage },
    author: a.author,
    publishedAt: a.publishedAt.toISOString(),
    category: a.category as NewsCategory,
    isBreaking: a.isBreaking,
    isFeatured: a.isFeatured,
    championships,
    tags,
    relevance,
    provenance: { source: `rss:${a.source.slug}`, updatedAt: a.ingestedAt.toISOString(), isFixture: a.isFixture },
  };
}
