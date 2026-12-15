import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { getPreferences, listBookmarks, listFeeds, listFollows } from "@/server/users";
import { ChampionshipBadge, EmptyState, FixtureBadge, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { describeFilter, feedHref } from "./_components/feed-href";
import { PreferencesForm } from "./_components/preferences-form";
import { RemoveButton } from "./_components/remove-button";
import { SignOutButton } from "./_components/sign-out-button";
import type { BookmarkView, FeedView, FollowView } from "./_components/types";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8 md:py-14">
      <Suspense fallback={<AccountSkeleton />}>
        <AccountContent />
      </Suspense>
    </div>
  );
}

async function AccountContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");

  const [prefs, feeds, follows, bookmarks] = await Promise.all([
    getPreferences(user.id),
    listFeeds(user.id),
    listFollows(user.id),
    listBookmarks(user.id),
  ]);

  return (
    <>
      <header className="mb-12 flex flex-wrap items-end justify-between gap-6 border-b border-line-strong pb-6">
        <div className="border-l-2 border-accent pl-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">Account</p>
          <h1 className="mt-1 font-display text-4xl font-bold uppercase italic leading-none tracking-tight text-ink-1 md:text-5xl">
            {user.displayName || "Your Apex"}
          </h1>
          <p className="mt-2 font-mono text-xs text-ink-2">{user.email}</p>
        </div>
        <SignOutButton />
      </header>

      <div className="grid gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section aria-labelledby="prefs-h">
          <SectionHeader eyebrow="Settings" title={<span id="prefs-h">Preferences</span>} />
          <PreferencesForm initial={prefs} />
        </section>

        <div className="flex flex-col gap-14">
          <FeedsSection feeds={feeds} />
          <FollowsSection follows={follows} />
          <BookmarksSection bookmarks={bookmarks} />
        </div>
      </div>
    </>
  );
}

function Count({ n }: { n: number }) {
  return <span className="ml-2 font-mono text-sm font-normal not-italic text-ink-3 tabular-nums">{n}</span>;
}

function FeedsSection({ feeds }: { feeds: FeedView[] }) {
  return (
    <section aria-labelledby="feeds-h">
      <SectionHeader
        eyebrow="News"
        title={
          <span id="feeds-h">
            Saved feeds
            <Count n={feeds.length} />
          </span>
        }
      />
      {feeds.length === 0 ? (
        <EmptyState
          title="No saved feeds"
          description="Build a filter on the news page — drivers, teams, events, publishers — and save it to come back to it in one click."
          action={
            <Link href="/news" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Go to news
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {feeds.map((f) => (
            <li key={f.id} className="flex items-center gap-4 py-3">
              <Link href={feedHref(f.filter)} className="group min-w-0 flex-1">
                <p className="truncate font-display text-base font-semibold uppercase tracking-tight text-ink-1 group-hover:text-accent">{f.name}</p>
                <p className="truncate font-mono text-[11px] text-ink-3">{describeFilter(f.filter)}</p>
              </Link>
              <RemoveButton url={`/api/me/feeds/${encodeURIComponent(f.id)}`} label="Delete" pendingLabel="Deleting…" srLabel={`Delete saved feed ${f.name}`} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const KIND_LABEL: Record<FollowView["entityKind"], string> = {
  DRIVER: "Driver",
  TEAM: "Team",
  CIRCUIT: "Circuit",
  MEETING: "Event",
  SESSION: "Session",
  SEASON: "Season",
  CHAMPIONSHIP: "Series",
};

function followHref(f: FollowView): string | null {
  const slug = f.entity?.slug;
  if (!slug) return null;
  switch (f.entityKind) {
    case "DRIVER":
      return `/drivers/${slug}`;
    case "TEAM":
      return `/teams/${slug}`;
    case "MEETING":
    case "SESSION":
      return `/races/${slug}`;
    default:
      return null;
  }
}

function FollowsSection({ follows }: { follows: FollowView[] }) {
  return (
    <section aria-labelledby="follows-h">
      <SectionHeader
        eyebrow="Following"
        title={
          <span id="follows-h">
            Drivers, teams &amp; events
            <Count n={follows.length} />
          </span>
        }
      />
      {follows.length === 0 ? (
        <EmptyState
          title="Not following anything yet"
          description="Follow drivers and teams from their profile pages to build your personal paddock."
          action={
            <Link href="/drivers" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Browse drivers
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {follows.map((f) => {
            const href = followHref(f);
            const label = f.entity?.label ?? "No longer available";
            return (
              <li key={f.id} className="flex items-center gap-4 py-3">
                <span className="w-16 shrink-0 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-3">{KIND_LABEL[f.entityKind]}</span>
                {f.entity?.championship && <ChampionshipBadge code={f.entity.championship} />}
                <span className="min-w-0 flex-1 truncate text-sm">
                  {href ? (
                    <Link href={href} className="text-ink-1 hover:text-accent">
                      {label}
                    </Link>
                  ) : (
                    <span className={f.entity ? "text-ink-1" : "text-ink-3 italic"}>{label}</span>
                  )}
                </span>
                <RemoveButton
                  url={`/api/me/follows?entityKind=${f.entityKind}&entityId=${encodeURIComponent(f.entityId)}`}
                  label="Unfollow"
                  pendingLabel="…"
                  srLabel={`Unfollow ${label}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

function BookmarksSection({ bookmarks }: { bookmarks: BookmarkView[] }) {
  return (
    <section aria-labelledby="bookmarks-h">
      <SectionHeader
        eyebrow="Reading list"
        title={
          <span id="bookmarks-h">
            Bookmarks
            <Count n={bookmarks.length} />
          </span>
        }
      />
      {bookmarks.length === 0 ? (
        <EmptyState title="No bookmarks" description="Bookmark stories from the news feed to read them later." />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {bookmarks.map((b) => (
            <li key={b.articleId} className="flex items-start gap-4 py-3">
              <div className="min-w-0 flex-1">
                <a
                  href={b.article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="line-clamp-2 text-sm font-medium text-ink-1 hover:text-accent"
                >
                  {b.article.title}
                </a>
                <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-3">
                  {b.article.isFixture && <FixtureBadge />}
                  <span>{b.article.publisher.name}</span>
                  <span aria-hidden>·</span>
                  <time dateTime={b.article.publishedAt}>{dateFmt.format(new Date(b.article.publishedAt))}</time>
                </p>
              </div>
              <RemoveButton
                url={`/api/me/bookmarks?articleId=${encodeURIComponent(b.articleId)}`}
                label="Remove"
                srLabel={`Remove bookmark: ${b.article.title}`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AccountSkeleton() {
  return (
    <div aria-busy aria-label="Loading account">
      <div className="mb-12 border-b border-line-strong pb-6">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-3 h-10 w-72" />
        <Skeleton className="mt-3 h-3 w-48" />
      </div>
      <div className="grid gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Skeleton className="h-80 w-full" />
        <div className="flex flex-col gap-6">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}
