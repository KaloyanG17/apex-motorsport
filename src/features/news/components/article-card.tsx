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
            {t.color && <span aria-hidden className="size-2.5 shrink-0 rounded-full border-[1.5px] border-line-strong" style={{ backgroundColor: t.color }} />}
            <span className="truncate">{t.label}</span>
          </>
        );
        const cls =
          "inline-flex max-w-[14rem] items-center gap-1.5 rounded-full border-2 border-line bg-surface-0 px-2 py-0.5 text-xs font-bold text-ink-2 transition-colors duration-[var(--dur-1)]";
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
      <span className="relative h-2 w-10 overflow-hidden rounded-full border-[1.5px] border-line-strong bg-surface-2" aria-hidden>
        <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </span>
      <span className="tabular">{pct}% match</span>
    </span>
  );
}

function Meta({ a, showRelevance }: { a: ArticleCardData; showRelevance: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 type-meta">
      {a.isBreaking && <span className="rounded-full border-2 border-[#101421] bg-live px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">Breaking</span>}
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
      <article className="group relative pb-2">
        <ImageWithScrim src={a.imageUrl} alt="" ratio="21/9" scrim="bottom" priority={priority} zoomOnHover className="sticker min-h-[300px] !rounded-[28px] !shadow-[var(--shadow-sticker-lg)]">
          <div className="max-w-4xl">
            <Meta a={a} showRelevance={showRelevance} />
            <h2 className="mt-3 font-poster text-3xl uppercase leading-[0.95] tracking-[0.01em] text-ink-1 md:text-5xl">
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
      <article className="group relative flex gap-3 border-b-2 border-dashed border-line py-3">
        <ImageWithScrim src={a.imageUrl} alt="" ratio="4/3" scrim="none" className="w-24 shrink-0 rounded-[12px] border-2 border-line-strong md:w-28" />
        <div className="min-w-0 flex-1">
          <Meta a={a} showRelevance={showRelevance} />
          <h3 className="mt-1 type-headline text-[15px] leading-snug text-ink-1 group-hover:text-accent">
            <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
              {a.title}
            </Link>
          </h3>
        </div>
      </article>
    );
  }

  return (
    <article className="sticker sticker-hover group relative flex h-full flex-col overflow-hidden focus-within:outline-3 focus-within:outline-focus">
      {accent && <span aria-hidden className="h-2.5 w-full border-b-2 border-line-strong" style={{ backgroundColor: accent }} />}
      <ImageWithScrim src={a.imageUrl} alt="" ratio="16/9" scrim="none" zoomOnHover priority={priority} className="border-b-2 border-line-strong" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Meta a={a} showRelevance={showRelevance} />
        <h3 className="type-headline leading-snug text-ink-1 group-hover:text-accent">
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
