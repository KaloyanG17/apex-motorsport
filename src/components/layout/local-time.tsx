"use client";

import { Suspense, use } from "react";
import { browser } from "react-dom";

const PRESETS = {
  session: { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  dayMonth: { day: "numeric", month: "short" },
  dateTime: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

function Local({ iso, preset }: { iso: string; preset: keyof typeof PRESETS }) {
  use(browser("Local time depends on the visitor's time zone."));
  const d = new Date(iso);
  return <>{new Intl.DateTimeFormat(undefined, PRESETS[preset]).format(d)}</>;
}

/**
 * Renders `utcText` (deterministic, server/prerender-safe) and swaps to the visitor's local time in the browser.
 * Always wrapped in a <time dateTime> for machines.
 */
export function LocalTime({
  iso,
  utcText,
  preset = "session",
  className,
}: {
  iso: string;
  utcText: string;
  preset?: keyof typeof PRESETS;
  className?: string;
}) {
  const ok = !Number.isNaN(new Date(iso).getTime());
  return (
    <time dateTime={ok ? iso : undefined} className={className} title={utcText}>
      {ok ? (
        <Suspense fallback={utcText}>
          <Local iso={iso} preset={preset} />
        </Suspense>
      ) : (
        utcText
      )}
    </time>
  );
}
