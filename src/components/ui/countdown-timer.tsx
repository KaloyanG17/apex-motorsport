"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
};
// floor to the second so the snapshot is stable between calls within the same tick
const getNow = () => Math.floor(Date.now() / 1000) * 1000;
const getServerNow = () => null;

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Live countdown to a session start. SSR renders placeholders ("--") and hydrates to the real
 * value — no hydration mismatch. role="timer" (aria-live off) so screen readers aren't spammed;
 * the absolute start time is always present in a <time> element.
 */
export function CountdownTimer({
  target,
  label,
  completeLabel = "Session started",
  variant = "blocks",
  showSeconds = true,
  onComplete,
  className,
}: {
  /** ISO string, Date or epoch ms */
  target: string | number | Date;
  /** e.g. "Lights out in" */
  label?: string;
  completeLabel?: string;
  variant?: "blocks" | "inline";
  showSeconds?: boolean;
  onComplete?: () => void;
  className?: string;
}) {
  const now = useSyncExternalStore(subscribe, getNow, getServerNow);
  const targetMs = new Date(target).getTime();
  const remaining = now == null ? null : targetMs - now;
  const done = remaining != null && remaining <= 0;
  const fired = useRef(false);

  useEffect(() => {
    if (done && !fired.current) {
      fired.current = true;
      onComplete?.();
    }
    if (!done) fired.current = false;
  }, [done, onComplete]);

  const p = remaining == null ? null : parts(remaining);
  const iso = Number.isNaN(targetMs) ? undefined : new Date(targetMs).toISOString();
  const units: { key: "d" | "h" | "m" | "s"; label: string }[] = [
    { key: "d", label: "Days" },
    { key: "h", label: "Hrs" },
    { key: "m", label: "Min" },
    ...(showSeconds ? [{ key: "s" as const, label: "Sec" }] : []),
  ];

  if (done) {
    return (
      <p className={cn("font-mono text-xs font-semibold uppercase tracking-[0.16em] text-ink-2", className)}>
        {completeLabel}
      </p>
    );
  }

  if (variant === "inline") {
    return (
      <span role="timer" className={cn("type-data inline-flex items-baseline gap-1.5 text-ink-1", className)}>
        {label && <span className="type-meta">{label}</span>}
        <time dateTime={iso}>
          {p ? `${p.d > 0 ? `${p.d}d ` : ""}${pad(p.h)}:${pad(p.m)}${showSeconds ? `:${pad(p.s)}` : ""}` : "--:--:--"}
        </time>
      </span>
    );
  }

  return (
    <div role="timer" className={cn("inline-flex flex-col gap-2", className)}>
      {label && <p className="type-eyebrow">{label}</p>}
      <time dateTime={iso} className="flex items-stretch gap-2">
        {units.map((u) => (
          <span key={u.key} className="flex min-w-14 flex-col items-center rounded-[14px] border-2 border-line-strong bg-surface-1 px-2.5 py-2 shadow-[var(--shadow-sticker-sm)]">
            <span className="type-number text-3xl text-ink-1">{p ? pad(p[u.key]) : "--"}</span>
            <span className="mt-1 text-[10px] font-extrabold uppercase tracking-wide text-ink-3">{u.label}</span>
          </span>
        ))}
      </time>
    </div>
  );
}
