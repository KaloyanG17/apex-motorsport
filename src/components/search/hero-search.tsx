import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Example queries shown under the search box (suggestions only — they just run a search). */
export const SEARCH_SUGGESTIONS = ["Verstappen", "Norris", "Ferrari", "Monaco", "Silverstone", "Sprint", "Formula 2"] as const;

/**
 * Big chunky sticker search box that submits to /search (works without JS via next/form,
 * which upgrades to a client-side navigation when hydrated).
 * Extra `hidden` params (e.g. the current type filter) are carried through.
 */
export function HeroSearch({
  defaultValue = "",
  placeholder = "Find any driver, team, race or story…",
  suggestions = true,
  hidden,
  autoFocus = false,
  className,
  id = "hero-search-q",
}: {
  defaultValue?: string;
  placeholder?: string;
  suggestions?: boolean;
  hidden?: Record<string, string | undefined>;
  autoFocus?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      <Form
        action="/search"
        role="search"
        className="theme-day group flex h-16 items-center gap-2 rounded-full border-[2.5px] border-[#101421] bg-white pr-2 pl-2 shadow-[-5px_5px_0_0_#101421] transition-shadow duration-200 focus-within:shadow-[-7px_7px_0_0_#101421] md:h-[72px]"
      >
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sun text-[#101421] md:size-12">
          <Search className="size-5" />
        </span>
        <label htmlFor={id} className="sr-only">
          Search drivers, teams, races, circuits and news
        </label>
        <input
          id={id}
          key={defaultValue}
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder={placeholder}
          maxLength={100}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus={autoFocus}
          className="h-full min-w-0 flex-1 bg-transparent font-sans text-base font-semibold text-[#101421] placeholder:text-[#5c6276] focus:outline-none md:text-lg"
        />
        {hidden &&
          Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
        <button
          type="submit"
          className="h-11 shrink-0 rounded-full border-2 border-[#101421] bg-accent px-5 text-sm font-extrabold text-white transition-transform duration-200 ease-[var(--ease-bounce)] hover:-rotate-2 hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent md:h-12 md:px-7 md:text-base"
        >
          Search
        </button>
      </Form>
      {suggestions && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="font-script text-xl font-bold text-ink-2">try</span>
          {SEARCH_SUGGESTIONS.map((q, i) => (
            <Link
              key={q}
              href={`/search?q=${encodeURIComponent(q)}`}
              className={cn(
                "rounded-full border-2 border-line-strong px-3 py-1 text-[13px] font-bold text-ink-1 transition-transform duration-200 ease-[var(--ease-bounce)] hover:-translate-y-0.5 hover:-rotate-2",
                ["bg-sky", "bg-sun-soft", "bg-pink", "bg-grass", "bg-lilac", "bg-mint", "bg-salmon"][i % 7],
                "text-[#101421]",
              )}
            >
              {q}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
