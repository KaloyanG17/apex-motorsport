"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useFollows, useSession } from "@/components/providers/use-session";
import { ChampionshipBadge } from "@/components/ui/primitives";
import { newsFilterHref } from "@/lib/url-state/news-filter";
import { entityHref } from "../routes";

/**
 * Personalised strip — only for signed-in users who follow something. Renders nothing otherwise
 * (and nothing at all if the auth endpoints are unavailable).
 */
export function ForYouStrip() {
  const session = useSession();
  const authed = session.status === "authenticated";
  const follows = useFollows(authed);
  const items = (follows.data ?? []).filter((f) => f.slug);
  if (!authed || items.length === 0) return null;

  const drivers = items.filter((f) => f.kind === "driver").map((f) => f.slug!);
  const teams = items.filter((f) => f.kind === "team").map((f) => f.slug!);
  const meetings = items.filter((f) => f.kind === "meeting").map((f) => f.slug!);
  const feed = drivers.length || teams.length || meetings.length ? newsFilterHref("/news", { drivers, teams, meetings }) : null;
  const name = session.user.displayName?.split(" ")[0];

  return (
    <motion.section
      aria-label="Following"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
      className="sticker flex flex-col gap-3 px-5 py-3 md:flex-row md:items-center md:gap-5"
    >
      <p className="shrink-0 font-script text-xl font-bold text-ink-1">
        <span className="text-accent">●</span> {name ? `${name}'s grid` : "Following"}
      </p>
      <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
        {items.slice(0, 12).map((f) => {
          const href = entityHref({ kind: f.kind, slug: f.slug!, id: f.id, championship: f.championship });
          if (!href) return null;
          return (
            <li key={`${f.kind}:${f.id}`} className="shrink-0">
              <Link
                href={href}
                className="flex h-9 items-center gap-2 rounded-full border-2 border-line-strong bg-surface-0 pr-3.5 pl-1.5 text-sm font-bold text-ink-1 hover:bg-sun-soft"
              >
                <span aria-hidden className="size-5 rounded-full border-2 border-line-strong" style={{ backgroundColor: f.color ?? "var(--color-surface-3)" }} />
                {f.championship && <ChampionshipBadge code={f.championship} />}
                <span className="whitespace-nowrap">{f.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {feed && (
        <Link href={feed} className="shrink-0 text-[13px] font-extrabold text-ink-1 underline decoration-2 decoration-accent underline-offset-4 hover:text-accent">
          Your news feed →
        </Link>
      )}
    </motion.section>
  );
}
