import { cacheLife, cacheTag } from "next/cache";
import type { ArticleCard } from "@/contracts/news";
import { EmptyState, FixtureBadge } from "@/components/ui";

async function loadNews(kind: "driver" | "team" | "meeting", slug: string, limit: number): Promise<ArticleCard[] | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  try {
    // News feature (parallel workstream) — contract §4 `getEntityNews`.
    const mod = await import("@/features/news/server");
    return await mod.getEntityNews(kind, slug, limit);
  } catch {
    return null;
  }
}

/** Latest linked articles for an entity (headline + permitted excerpt + link-out with attribution). */
export async function EntityNews({ kind, slug, limit = 6, label }: { kind: "driver" | "team" | "meeting"; slug: string; limit?: number; label: string }) {
  const items = await loadNews(kind, slug, limit);
  if (!items) return <EmptyState title="News unavailable" description="The news service could not be reached. Try again shortly." />;
  if (!items.length) return <EmptyState title="No recent coverage" description={`No articles linked to ${label} yet.`} />;
  return (
    <ul className="divide-y-2 divide-dashed divide-line rounded-[22px] border-[2.5px] border-line-strong bg-surface-1 px-4 shadow-sticker">
      {items.map((a) => (
        <li key={a.id} className="group relative flex gap-4 py-3">
          {a.imageUrl && (
            // remote publisher image: plain <img> per ARCHITECTURE §5 (host may not be in next.config)
            // eslint-disable-next-line @next/next/no-img-element
            <img src={a.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="hidden h-16 w-28 shrink-0 object-cover sm:block" />
          )}
          <div className="min-w-0">
            <p className="type-meta">
              {a.publisher.name} ·{" "}
              <time dateTime={a.publishedAt}>
                {new Date(a.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
              </time>
              {a.provenance.isFixture && <FixtureBadge className="ml-2" />}
            </p>
            <a href={a.url} target="_blank" rel="noopener noreferrer" className="type-headline mt-1 block text-ink-1 after:absolute after:inset-0 group-hover:underline">
              {a.title}
            </a>
            {a.excerpt && <p className="mt-1 line-clamp-2 text-sm text-ink-2">{a.excerpt}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
