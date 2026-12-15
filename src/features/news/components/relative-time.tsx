"use client";

import { useSyncExternalStore } from "react";
import { formatDistanceToNowStrict } from "date-fns";

/** One shared minute ticker for every <RelativeTime> on the page. */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let tick = 0;
function subscribe(cb: () => void) {
  listeners.add(cb);
  timer ??= setInterval(() => {
    tick++;
    listeners.forEach((l) => l());
  }, 60_000);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const absolute = (d: Date) =>
  d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";

/**
 * "3h ago" on the client; a deterministic absolute UTC time during SSR/prerender (no Date.now() in render
 * on the server, so it is safe under Cache Components and hydration-stable).
 */
export function RelativeTime({ iso, className }: { iso: string; className?: string }) {
  const date = new Date(iso);
  const label = useSyncExternalStore(
    subscribe,
    () => `${tick}|${formatDistanceToNowStrict(date, { addSuffix: true })}`,
    () => `s|${absolute(date)}`,
  ).split("|")[1];
  return (
    <time dateTime={iso} title={absolute(date)} className={className}>
      {label}
    </time>
  );
}
