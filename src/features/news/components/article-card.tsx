import Link from "next/link";
import type { ArticleCard as ArticleCardData, ArticleTag } from "@/contracts/news";
import { ChampionshipBadge, FixtureBadge, ImageWithScrim } from "@/components/ui";
import { driverHref, meetingHref, teamHref } from "@/components/layout/routes";
import { cn } from "@/lib/utils";
import { CATEGORY_LABELS } from "../lib/types";
import { RelativeTime } from "./relative-time";

export const newsArticleHref = (id: string) => `/news/${encodeURIComponent(id)}`;

function tagHref(t: ArticleTag): string | null {
  if (t.kind === "driver") return driverHref(t.slug);
  if (t.kind === "team") return teamHref(t.slug);
  if (t.kind === "meeting") return meetingHref(t.slug);
  return null;
}

/** Entity tags (drivers/teams/races) linking to their pages; sit above the card's stretched link. */
export function ArticleTags({ tags, max = 3, className }: { tags: ArticleTag[]; max?: number; className?: string }) {
  const shown = tags.filter((t) => t.confidence >= 0.6).slice(0, max);
  if (!shown.length) return null;
  return (
    <ul className={cn("relative z-10 flex flex-wrap gap-1.5", className)} aria-label="Tagged">
      {shown.map((t) => {
        const href = tagHref(t);
        const inner = (
          <>
            {t.color && <span aria-hidden className="h-3 w-[3px] shrink-0" style={{ backgroundColor: t.color }} />}
            <span className="truncate">{t.label}</span>
          </>
        );
        const cls =
          "inline-flex max-w-[14rem] items-center gap-1.5 rounded-sm border border-line bg-surface-2 px-1.5 py-0.5 text-xs text-ink-2 transition-colors duration-[var(--dur-1)]";
        return (
          <li key={`${t.kind}:${t.id}`}>
            {href ? (
              <Link href={href} className={cn(cls, "hover:border-line-strong hover:text-ink-1")}>
                {inner}
              </Link>
            ) : (
              <span className={cls}>{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function RelevanceMeter({ value, className }: { value: number; className?: string }) {
  const pct = Math.round(value * 100);
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-3", className)} title="Match strength for your filters">
      <span className="relative h-1 w-10 bg-surface-3" aria-hidden>
        <span className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${pct}%` }} />
      </span>
      <span className="tabular">{pct}% match</span>
    </span>
  );
}

function Meta({ a, showRelevance }: { a: ArticleCardData; showRelevance: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 type-meta">
      {a.isBreaking && <span className="bg-accent-strong px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">Breaking</span>}
      {a.championships.map((c) => (
        <ChampionshipBadge key={c} code={c} />
      ))}
      <span className="font-semibold text-ink-2">{a.publisher.name}</span>
      <span aria-hidden>·</span>
      <RelativeTime iso={a.publishedAt} />
      <span aria-hidden>·</span>
      <span>{CATEGORY_LABELS[a.category]}</span>
      {a.provenance.isFixture && <FixtureBadge />}
      {showRelevance && a.relevance !== null && <RelevanceMeter value={a.relevance} className="ml-auto" />}
    </div>
  );
}

/**
 * News card. Variants: `lead` (hero, headline over image), `standard` (image top), `compact` (text row with thumb).
 * The whole card links to the in-app article page; tags link to entity pages above the stretched link.
 */
export function ArticleCard({
  article: a,
  variant = "standard",
  showRelevance = false,
  priority = false,
}: {
  article: ArticleCardData;
  variant?: "lead" | "standard" | "compact";
  showRelevance?: boolean;
  priority?: boolean;
}) {
  const href = newsArticleHref(a.id);
  const accent = a.tags.find((t) => t.color)?.color;

  if (variant === "lead") {
    return (
      <article className="group relative border-b border-line pb-6">
        <ImageWithScrim src={a.imageUrl} alt="" ratio="21/9" scrim="bottom" priority={priority} zoomOnHover className="min-h-[300px]">
          <div className="max-w-4xl">
            <Meta a={a} showRelevance={showRelevance} />
            <h2 className="mt-3 font-display text-3xl font-bold leading-[1.02] tracking-tight text-ink-1 stretch-semi md:text-5xl">
              <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
                {a.title}
              </Link>
            </h2>
          </div>
        </ImageWithScrim>
        {a.excerpt && <p className="mt-4 max-w-3xl text-base text-ink-2 md:text-lg">{a.excerpt}</p>}
        <ArticleTags tags={a.tags} max={5} className="mt-3" />
      </article>
    );
  }

  if (variant === "compact") {
    return (
      <article className="group relative flex gap-3 border-b border-line py-3">
        <ImageWithScrim src={a.imageUrl} alt="" ratio="4/3" scrim="none" className="w-24 shrink-0 md:w-28" />
        <div className="min-w-0 flex-1">
          <Meta a={a} showRelevance={showRelevance} />
          <h3 className="mt-1 type-headline text-[15px] leading-snug text-ink-1 group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">
            <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
              {a.title}
            </Link>
          </h3>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex h-full flex-col border-t-2 border-line bg-surface-1 transition-colors duration-[var(--dur-1)] hover:bg-surface-2 focus-within:outline-2 focus-within:outline-focus" style={accent ? { borderTopColor: accent } : undefined}>
      <ImageWithScrim src={a.imageUrl} alt="" ratio="16/9" scrim="none" zoomOnHover priority={priority} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Meta a={a} showRelevance={showRelevance} />
        <h3 className="type-headline leading-snug text-ink-1">
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
            {a.title}
          </Link>
        </h3>
        {a.excerpt && <p className="line-clamp-3 text-sm text-ink-2">{a.excerpt}</p>}
        <ArticleTags tags={a.tags} className="mt-auto pt-2" />
      </div>
    </article>
  );
}
