"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CHAMPIONSHIPS, type ChampionshipCode } from "@/contracts/common";
import { useChampionshipScope } from "@/components/providers/championship-store";
import { ALL_CHAMPIONSHIPS, withScope } from "@/lib/url-state/championship-scope";
import { cn } from "@/lib/utils";

const COLOR: Record<ChampionshipCode, { bar: string; on: string }> = {
  F1: { bar: "bg-f1", on: "border-f1/70 bg-f1/15" },
  F2: { bar: "bg-f2", on: "border-f2/70 bg-f2/15" },
  F3: { bar: "bg-f3", on: "border-f3/70 bg-f3/15" },
};

/**
 * F1/F2/F3 multi-select. Updates the persisted store AND the current URL's `?c=` (other params kept),
 * so the page re-renders for the new scope and the URL stays shareable.
 */
export function ScopeSwitcher({ className, size = "sm" }: { className?: string; size?: "sm" | "lg" }) {
  const { scope, isAll, toggle, setScope } = useChampionshipScope();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const apply = (next: readonly ChampionshipCode[]) => {
    const { pathname, search, hash } = window.location;
    startTransition(() => router.replace(withScope(`${pathname}${search}${hash}`, next), { scroll: false }));
  };

  return (
    <div
      role="group"
      aria-label="Championship scope"
      aria-busy={pending || undefined}
      className={cn("flex items-center gap-1", className)}
    >
      <span
        className={cn(
          "mr-1.5 font-mono tracking-[0.2em] text-ink-3 uppercase",
          size === "lg" ? "text-[11px]" : "hidden text-[10px] md:inline",
        )}
      >
        Series
      </span>
      {CHAMPIONSHIPS.map((code) => {
        const on = scope.includes(code);
        const locked = on && scope.length === 1;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={on}
            aria-disabled={locked || undefined}
            title={locked ? "At least one championship stays selected" : `${on ? "Hide" : "Show"} Formula ${code.slice(1)}`}
            onClick={() => {
              if (locked) return;
              apply(toggle(code));
            }}
            className={cn(
              "group relative flex items-center gap-1.5 border pr-2 pl-0 font-display font-bold italic transition-colors duration-150 ease-apex",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
              size === "lg" ? "h-11 text-base" : "h-6 text-[11px]",
              on ? cn(COLOR[code].on, "text-ink-1") : "border-line text-ink-3 hover:border-line-strong hover:text-ink-2",
              locked && "cursor-not-allowed",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "h-full w-1 transition-opacity duration-150",
                COLOR[code].bar,
                on ? "opacity-100" : "opacity-30 group-hover:opacity-60",
              )}
            />
            {code}
          </button>
        );
      })}
      {!isAll && (
        <button
          type="button"
          onClick={() => {
            setScope(ALL_CHAMPIONSHIPS);
            apply(ALL_CHAMPIONSHIPS);
          }}
          className={cn(
            "ml-1 font-mono tracking-[0.15em] text-ink-3 uppercase underline-offset-4 hover:text-ink-1 hover:underline focus-visible:outline-2 focus-visible:outline-accent",
            size === "lg" ? "text-[11px]" : "text-[10px]",
          )}
        >
          All
        </button>
      )}
    </div>
  );
}

/** Thin tri-colour rule under the masthead reflecting the active scope. */
export function ScopeRule() {
  const { scope } = useChampionshipScope();
  return (
    <div aria-hidden className="flex h-0.5 w-full">
      {CHAMPIONSHIPS.map((c) => (
        <span
          key={c}
          className={cn("h-full flex-1 transition-opacity duration-300 ease-apex", COLOR[c].bar, scope.includes(c) ? "opacity-100" : "opacity-15")}
        />
      ))}
    </div>
  );
}
