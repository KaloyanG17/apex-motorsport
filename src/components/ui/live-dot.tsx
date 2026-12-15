import { cn } from "@/lib/utils";

const tones = {
  live: { dot: "bg-live", text: "text-live" },
  ok: { dot: "bg-ok", text: "text-ok" },
  warn: { dot: "bg-warn", text: "text-warn" },
  idle: { dot: "bg-ink-3", text: "text-ink-3" },
} as const;

/**
 * Pulsing status indicator. Only use tone="live" when the data is genuinely live
 * (LiveSessionState.mode === "LIVE"). The pulse is disabled under reduced motion.
 */
export function LiveDot({
  label,
  srLabel,
  tone = "live",
  pulse,
  className,
}: {
  /** Visible label, e.g. "Live" / "Historical". */
  label?: string;
  /** Screen-reader text when there is no visible label. */
  srLabel?: string;
  tone?: keyof typeof tones;
  /** Defaults to true for tone="live". */
  pulse?: boolean;
  className?: string;
}) {
  const t = tones[tone];
  const doPulse = pulse ?? tone === "live";
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="relative inline-flex size-2 shrink-0" aria-hidden>
        {doPulse && <span className={cn("absolute inset-0 animate-live-pulse rounded-full", t.dot)} />}
        <span className={cn("relative inline-flex size-2 rounded-full", t.dot)} />
      </span>
      {label ? (
        <span className={cn("font-mono text-[11px] font-semibold uppercase tracking-[0.16em]", t.text)}>{label}</span>
      ) : (
        srLabel && <span className="sr-only">{srLabel}</span>
      )}
    </span>
  );
}
