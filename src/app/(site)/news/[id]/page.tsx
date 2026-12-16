import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ChampionshipBadge, FixtureBadge, ImageWithScrim, ProvenanceNote, SectionHeader, Skeleton, buttonVariants } from "@/components/ui";
import { ArticleCard, ArticleTags } from "@/features/news/components/article-card";
import { BookmarkButton } from "@/features/news/components/bookmark-button";
import { RelativeTime } from "@/features/news/components/relative-time";
import { CATEGORY_LABELS } from "@/features/news/lib/types";
import { getArticle } from "@/features/news/server";

type Params = Promise<{ id: string }>;

const load = cache(getArticle);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const a = await load((await params).id);
  if (!a) return { title: "Article not found" };
  return {
    title: a.title,
    description: a.excerpt ?? `${a.publisher.name} — ${a.title}`,
    alternates: { canonical: `/news/${a.id}` },
    openGraph: { title: a.title, description: a.excerpt ?? undefined, images: a.imageUrl ? [a.imageUrl] : undefined, type: "article" },
  };
}

export default function ArticlePage({ params }: { params: Params }) {
  return (
    <div className="page-container pb-16 pt-6 md:pt-8">
      <Link href="/news" className="inline-flex items-center gap-1.5 type-meta hover:text-ink-1">
        <ArrowLeft aria-hidden className="size-3.5" /> All news
      </Link>
      <Suspense fallback={<ArticleSkeleton />}>
        <ArticleView params={params} />
      </Suspense>
    </div>
  );
}

async function ArticleView({ params }: { params: Params }) {
  const a = await load((await params).id);
  if (!a) notFound();
  const fullDate = new Date(a.publishedAt).toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" });

  return (
    <>
      <article className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="sticker min-w-0 p-5 md:p-8">
          <div className="flex flex-wrap items-center gap-2 type-meta">
            {a.isBreaking && <span className="rounded-full border-2 border-line-strong bg-accent px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white">Breaking</span>}
            {a.championships.map((c) => (
              <ChampionshipBadge key={c} code={c} />
            ))}
            <span className="rounded-full border-2 border-line-strong bg-lilac px-2.5 py-0.5 text-[11px] font-bold text-[#101421]">{CATEGORY_LABELS[a.category]}</span>
            {a.provenance.isFixture && <FixtureBadge />}
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl leading-[1.08] text-ink-1 [text-shadow:-2px_2px_0_var(--color-sun)] md:text-[44px]">{a.title}</h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 type-meta">
            <a href={a.publisher.homepage} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink-1 hover:underline">
              {a.publisher.name}
            </a>
            {a.author && (
              <>
                <span aria-hidden>·</span>
                <span>{a.author}</span>
              </>
            )}
            <span aria-hidden>·</span>
            <RelativeTime iso={a.publishedAt} />
            <span aria-hidden className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">{fullDate} UTC</span>
          </p>

          <ImageWithScrim src={a.imageUrl} alt="" ratio="16/9" scrim="none" priority credit={a.imageUrl ? `Image: ${a.publisher.name}` : null} className="mt-6" />

          {a.excerpt ? (
            <blockquote className="mt-6 rounded-[18px] border-2 border-line-strong bg-sun-soft/40 p-5">
              <p className="text-lg leading-relaxed text-ink-1 md:text-xl">{a.excerpt}</p>
              <footer className="mt-2 type-meta">Excerpt as published in the {a.publisher.name} feed</footer>
            </blockquote>
          ) : (
            <p className="mt-6 text-ink-2">{a.publisher.name} did not provide an excerpt for this story.</p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href={a.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "primary", size: "lg" })}>
              Read full article on {a.publisher.name} <ArrowUpRight aria-hidden className="size-4" />
            </a>
            <BookmarkButton articleId={a.id} />
          </div>
          <p className="mt-3 max-w-2xl text-xs text-ink-3">
            Apex shows the headline, the publisher&rsquo;s feed excerpt and image with attribution. The full story is on {a.publisher.name}.
          </p>

          {a.duplicateOf && (
            <p className="mt-6 rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm px-4 py-3 text-sm text-ink-2">
              First reported elsewhere:{" "}
              <Link href={`/news/${a.duplicateOf.id}`} className="text-ink-1 underline underline-offset-4">
                {a.duplicateOf.title}
              </Link>
            </p>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          {a.tags.length > 0 && (
            <section aria-labelledby="tags-h">
              <h2 id="tags-h" className="mb-3 font-display text-xl uppercase text-ink-1">
                In this story
              </h2>
              <ArticleTags tags={a.tags} max={12} />
            </section>
          )}
          {a.alsoReportedBy.length > 0 && (
            <section aria-labelledby="also-h">
              <h2 id="also-h" className="mb-3 font-display text-xl uppercase text-ink-1">
                Also reported by
              </h2>
              <ul className="divide-y-2 divide-dashed divide-line rounded-[22px] border-[2.5px] border-line-strong bg-surface-1 px-4 shadow-sticker">
                {a.alsoReportedBy.map((c) => (
                  <li key={c.id} className="py-2.5">
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className="group block">
                      <span className="type-meta font-semibold text-ink-2">{c.publisher.name}</span>
                      <span className="mt-0.5 flex items-start gap-1 text-sm text-ink-1 group-hover:underline">
                        {c.title} <ArrowUpRight aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ProvenanceNote provenance={a.provenance} />
        </aside>
      </article>

      {a.related.length > 0 && (
        <section className="mt-14" aria-labelledby="related-h">
          <SectionHeader eyebrow="Keep reading" title={<span id="related-h">Related stories</span>} />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {a.related.map((r) => (
              <li key={r.id}>
                <ArticleCard article={r} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function ArticleSkeleton() {
  return (
    <div aria-hidden className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-4 h-10 w-full" />
        <Skeleton className="mt-2 h-10 w-2/3" />
        <Skeleton className="mt-6 aspect-video w-full" />
        <Skeleton className="mt-6 h-16 w-full" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-5/6" />
      </div>
    </div>
  );
}
