"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CHAMPIONSHIPS, type ChampionshipCode } from "@/contracts/common";
import { useChampionshipScope } from "@/components/providers/championship-store";
import { ALL_CHAMPIONSHIPS, withScope } from "@/lib/url-state/championship-scope";
import { cn } from "@/lib/utils";

const COLOR: Record<ChampionshipCode, { bar: string; on: string }> = {
  F1: { bar: "bg-f1", on: "bg-f1 text-white" },
  F2: { bar: "bg-f2", on: "bg-f2 text-[#101421]" },
  F3: { bar: "bg-f3", on: "bg-f3 text-[#101421]" },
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
          "mr-1.5 font-script font-bold text-ink-2",
          size === "lg" ? "text-xl" : "hidden text-lg md:inline",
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
              "group relative flex items-center gap-1.5 rounded-full border-2 border-line-strong font-display transition-[transform,background-color,box-shadow] duration-200 ease-[var(--ease-bounce)]",
              "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent",
              size === "lg" ? "h-11 px-4 text-base" : "h-7 px-2.5 text-[12px]",
              on ? cn(COLOR[code].on, "shadow-[-2px_2px_0_0_var(--color-line-strong)]") : "bg-surface-1 text-ink-3 hover:-translate-y-0.5 hover:text-ink-1",
              locked && "cursor-not-allowed",
            )}
          >
            <span
              aria-hidden
              className={cn("size-2 rounded-full border-[1.5px] border-line-strong", on ? "bg-white" : COLOR[code].bar)}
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
            "ml-1 font-bold text-ink-2 underline decoration-2 decoration-accent underline-offset-4 hover:text-ink-1 focus-visible:outline-2 focus-visible:outline-accent",
            size === "lg" ? "text-sm" : "text-xs",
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
    <div aria-hidden className="flex h-1 w-full">
      {CHAMPIONSHIPS.map((c) => (
        <span
          key={c}
          className={cn("h-full flex-1 transition-opacity duration-300 ease-apex", COLOR[c].bar, scope.includes(c) ? "opacity-100" : "opacity-15")}
        />
      ))}
    </div>
  );
}
