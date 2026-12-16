import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * APEX logo — no image assets. A chunky outlined "APEX" in the poster face on a race-red sticker,
 * with a small hand-written descriptor.
 */
export function Wordmark({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Apex Motorsport — home"
      className={cn("group inline-flex items-center gap-2 rounded-full focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent", className)}
    >
      <span
        aria-hidden
        className="inline-flex h-10 items-center rounded-full border-2 border-[#101421] bg-accent px-3.5 pt-0.5 font-poster text-[22px] leading-none tracking-[0.04em] text-white shadow-[-3px_3px_0_0_#101421] transition-transform duration-200 ease-[var(--ease-bounce)] group-hover:-rotate-3"
      >
        Apex
      </span>
      {!compact && (
        <span aria-hidden className="hidden -rotate-3 font-script text-xl font-bold leading-[0.85] text-ink-1 sm:block lg:hidden xl:block">
          motorsport
          <br />
          <span className="text-accent">intelligence</span>
        </span>
      )}
    </Link>
  );
}
