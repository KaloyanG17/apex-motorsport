import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * APEX typographic logo — no image assets. A sheared accent "apex" wedge + condensed italic wordmark,
 * with a mono descriptor that drops away on small screens.
 */
export function Wordmark({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Apex Motorsport — home"
      className={cn(
        "group inline-flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent",
        className,
      )}
    >
      <span aria-hidden className="relative block h-6 w-3.5 shrink-0">
        <span className="absolute inset-y-0 left-0 w-1.5 -skew-x-[18deg] bg-accent transition-transform duration-300 ease-apex group-hover:translate-x-0.5" />
        <span className="absolute inset-y-0 left-2 w-1 -skew-x-[18deg] bg-ink-1/80" />
      </span>
      <span className="font-display text-[26px] leading-none font-black tracking-[-0.04em] text-ink-1 uppercase italic">
        Apex
      </span>
      {!compact && (
        <span className="hidden border-l border-line-strong pl-2.5 font-mono text-[9px] leading-[1.15] tracking-[0.22em] text-ink-3 uppercase sm:block">
          Motorsport
          <br />
          Intelligence
        </span>
      )}
    </Link>
  );
}
