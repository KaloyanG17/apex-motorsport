"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, CornerDownLeft, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { fetchApi } from "@/components/providers/fetch-json";
import { ChampionshipBadge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { useDebouncedValue, useFocusTrap, useModKey, useMounted, useScrollLock } from "../overlay-hooks";
import { useRecentSearches } from "./recent-searches";
import { SEARCH_MIN_CHARS, type SearchHit, type SearchResponse } from "./types";

/* ───────────────────────── open state (shared by triggers) ───────────────────────── */

export const useSearchPalette = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

/* ───────────────────────── trigger ───────────────────────── */

export function SearchTrigger({ className, variant = "bar" }: { className?: string; variant?: "bar" | "icon" | "stacked" }) {
  const setOpen = useSearchPalette((s) => s.setOpen);
  const mod = useModKey();
  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded-full border-2 border-line-strong bg-sun text-[#101421] shadow-[-2px_2px_0_0_var(--color-line-strong)] focus-visible:outline-3 focus-visible:outline-accent",
          className,
        )}
      >
        <Search className="h-[18px] w-[18px]" aria-hidden />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-keyshortcuts="Control+K Meta+K /"
      className={cn(
        "group flex items-center gap-2.5 rounded-full border-2 border-line-strong bg-surface-1 text-left font-semibold text-ink-3 shadow-[-3px_3px_0_0_var(--color-line-strong)] transition-[transform,box-shadow] duration-200 ease-[var(--ease-bounce)] hover:-translate-y-0.5 hover:translate-x-0.5 hover:text-ink-1 hover:shadow-[-5px_5px_0_0_var(--color-line-strong)] focus-visible:outline-3 focus-visible:outline-accent",
        variant === "stacked" ? "h-12 w-full px-4 text-sm" : "h-10 w-52 pl-1.5 pr-2 text-[13px] xl:w-64",
        className,
      )}
    >
      <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sun text-[#101421]"><Search className="h-3.5 w-3.5" /></span>
      <span className="flex-1 truncate">Drivers, teams, races, news…</span>
      {variant === "bar" && (
        <kbd className="flex h-6 items-center gap-0.5 rounded-full border-2 border-line px-1.5 font-sans text-[10px] font-bold text-ink-3">
          {mod === "⌘" ? "⌘" : "Ctrl"}
          <span>K</span>
        </kbd>
      )}
    </button>
  );
}

/* ───────────────────────── palette ───────────────────────── */

interface Option {
  id: string;
  label: string;
  run: () => void;
}

const SUGGESTIONS: { label: string; href: string; hint: string }[] = [
  { label: "Latest news", href: "/news", hint: "All championships" },
  { label: "F1 standings", href: "/championships?c=F1", hint: "Drivers & constructors" },
  { label: "Race calendar", href: "/races", hint: "Upcoming weekends" },
  { label: "Driver index", href: "/drivers", hint: "F1 · F2 · F3" },
  { label: "Live timing", href: "/live", hint: "Session data" },
  { label: "3D Experience", href: "/experience", hint: "Cars, helmets, circuits" },
];

async function fetchSearch(q: string, signal: AbortSignal): Promise<SearchResponse> {
  const r = await fetchApi<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}&limit=5`, { signal });
  if (r.kind === "ok") return r.data;
  throw new Error(r.kind === "error" ? r.message : "Search unavailable");
}

function relDate(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Mount once (in the site header). Handles ⌘K / Ctrl+K / "/" globally. */
export function CommandPalette() {
  const open = useSearchPalette((s) => s.open);
  const setOpen = useSearchPalette((s) => s.setOpen);
  const mounted = useMounted();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useSearchPalette.getState().open);
      } else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  // Activity may hide the layout on navigation; never come back to a stale open palette.
  useLayoutEffect(() => () => useSearchPalette.getState().setOpen(false), []);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>{open && <PaletteDialog key="palette" onClose={() => setOpen(false)} />}</AnimatePresence>,
    document.body,
  );
}

function PaletteDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const recent = useRecentSearches();

  useFocusTrap(panelRef, true, inputRef);
  useScrollLock(true);

  const trimmed = q.trim();
  const debounced = useDebouncedValue(trimmed, 180);
  const searching = debounced.length >= SEARCH_MIN_CHARS;

  const query = useQuery({
    queryKey: ["search", debounced],
    queryFn: ({ signal }) => fetchSearch(debounced, signal),
    enabled: searching,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 0,
  });

  const go = useCallback(
    (href: string, external: boolean, remember?: string) => {
      if (remember) recent.add(remember);
      onClose();
      if (external) window.open(href, "_blank", "noopener,noreferrer");
      else router.push(href);
    },
    [onClose, recent, router],
  );

  const seeAll = useCallback(() => go(`/search?q=${encodeURIComponent(trimmed)}`, false, trimmed), [go, trimmed]);

  // Flattened options in render order for keyboard navigation.
  const { options, sections } = useMemo(() => {
    const opts: Option[] = [];
    const secs: { title: string; action?: ReactNode; items: { opt: Option; hit?: SearchHit; hint?: string; recent?: boolean }[] }[] = [];
    const add = (opt: Option) => {
      opts.push(opt);
      return opt;
    };

    if (!searching || trimmed.length < SEARCH_MIN_CHARS) {
      if (recent.items.length) {
        secs.push({
          title: "Recent",
          items: recent.items.map((term) => ({
            opt: add({ id: `recent:${term}`, label: term, run: () => go(`/search?q=${encodeURIComponent(term)}`, false, term) }),
            recent: true,
          })),
        });
      }
      secs.push({
        title: "Jump to",
        items: SUGGESTIONS.map((s) => ({ opt: add({ id: `sugg:${s.href}`, label: s.label, run: () => go(s.href, false) }), hint: s.hint })),
      });
    } else if (query.data) {
      for (const g of query.data.groups) {
        secs.push({
          title: g.label,
          items: g.items.map((hit) => ({ opt: add({ id: hit.id, label: hit.label, run: () => go(hit.href, hit.external, trimmed) }), hit })),
        });
      }
      secs.push({
        title: "",
        items: [{ opt: add({ id: "see-all", label: `See all results for “${trimmed}”`, run: seeAll }) }],
      });
    }
    return { options: opts, sections: secs };
  }, [searching, trimmed, recent.items, query.data, go, seeAll]);

  const [prevLen, setPrevLen] = useState(options.length);
  if (prevLen !== options.length) {
    setPrevLen(options.length);
    setActive(0);
  }
  const activeIdx = Math.min(active, Math.max(options.length - 1, 0));
  const activeId = options[activeIdx] ? `${listboxId}-${activeIdx}` : undefined;

  useEffect(() => {
    if (!activeId) return;
    document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (options.length ? (Math.min(i, options.length - 1) + 1) % options.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (options.length ? (Math.min(i, options.length - 1) - 1 + options.length) % options.length : 0));
    } else if (e.key === "Home" && e.ctrlKey) {
      setActive(0);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opt = options[activeIdx];
      if (opt) opt.run();
      else if (trimmed.length >= SEARCH_MIN_CHARS) seeAll();
    }
  };

  const loading = searching && query.isFetching && !query.data;
  const errored = searching && query.isError && !query.data;
  const empty = searching && query.data && query.data.total === 0;
  let idx = -1;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-[8vh] sm:pt-[12vh]" onKeyDown={onKeyDown}>
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-[#0b1233]/60 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={onClose}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search Apex"
        initial={{ opacity: 0, y: -8, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.99 }}
        transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
        className="sticker relative flex max-h-[76vh] w-full max-w-2xl flex-col overflow-hidden !shadow-[var(--shadow-overlay)]"
      >
        <div className="flex h-1 w-full" aria-hidden>
          <span className="flex-1 bg-f1" />
          <span className="flex-1 bg-f2" />
          <span className="flex-1 bg-f3" />
        </div>
        <div className="flex items-center gap-3 border-b-2 border-line-strong bg-sun-soft/40 px-4">
          <Search className="h-4 w-4 shrink-0 text-ink-3" aria-hidden />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls={listboxId}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label="Search drivers, teams, races, circuits and news"
            placeholder="Search drivers, teams, races, circuits, news…"
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            className="h-14 flex-1 bg-transparent text-base text-ink-1 placeholder:text-ink-3 focus:outline-none"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                inputRef.current?.focus();
              }}
              className="text-ink-3 hover:text-ink-1 focus-visible:outline-2 focus-visible:outline-accent"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hidden rounded-full border-2 border-line-strong px-2 py-0.5 text-[10px] font-extrabold text-ink-2 hover:text-ink-1 focus-visible:outline-2 focus-visible:outline-accent sm:block"
          >
            ESC
          </button>
        </div>

        <div ref={listRef} id={listboxId} role="listbox" aria-label="Search results" className="flex-1 overflow-y-auto overscroll-contain py-1">
          {loading && (
            <div className="space-y-px px-2 py-2" aria-live="polite" aria-busy="true">
              <span className="sr-only">Searching…</span>
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-2 py-2.5">
                  <span className="h-6 w-1.5 animate-pulse rounded-full bg-surface-3" />
                  <span className="h-3 animate-pulse rounded-full bg-surface-3" style={{ width: `${40 + ((i * 17) % 40)}%` }} />
                </div>
              ))}
            </div>
          )}
          {errored && (
            <p role="alert" className="px-4 py-6 text-sm text-warn">
              Search is unavailable right now. Press Enter to try the full results page.
            </p>
          )}
          {empty && (
            <p className="px-4 pt-6 pb-2 text-sm text-ink-2" aria-live="polite">
              No matches for <span className="text-ink-1">“{debounced}”</span>.
            </p>
          )}
          {query.data && query.data.degraded.length > 0 && searching && (
            <p className="px-4 pt-2 font-mono text-[10px] tracking-wider text-warn uppercase">
              Partial results — {query.data.degraded.join(" & ")} search unavailable
            </p>
          )}

          {!loading &&
            sections.map((sec, si) => (
              <div key={`${sec.title}-${si}`} role="group" aria-label={sec.title || "More"} className={cn(si > 0 && sec.title && "mt-1")}>
                {sec.title && (
                  <div className="flex items-center justify-between px-4 pt-3 pb-1.5">
                    <p className="font-display text-sm tracking-wide text-ink-1 uppercase">{sec.title}</p>
                    {sec.title === "Recent" && (
                      <button
                        type="button"
                        onClick={() => recent.clear()}
                        className="rounded-full border-2 border-line-strong bg-sun px-2 py-0.5 text-[10px] font-extrabold text-[#101421] uppercase hover:bg-sun-soft focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
                {sec.items.map(({ opt, hit, hint, recent: isRecent }) => {
                  idx += 1;
                  const i = idx;
                  const selected = i === activeIdx;
                  return (
                    <div
                      key={opt.id}
                      id={`${listboxId}-${i}`}
                      role="option"
                      aria-selected={selected}
                      onMouseMove={() => active !== i && setActive(i)}
                      onClick={opt.run}
                      className={cn(
                        "relative mx-2 flex cursor-pointer items-center gap-3 rounded-[12px] border-2 px-3 py-2 text-sm",
                        selected ? "border-line-strong bg-sun-soft text-ink-1 shadow-[var(--shadow-sticker-sm)]" : "border-transparent text-ink-2",
                      )}
                    >
                                            {hit ? (
                        <span aria-hidden className="h-7 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: hit.color ?? "var(--color-line-strong)" }} />
                      ) : (
                        <span aria-hidden className="flex h-7 w-1.5 shrink-0 rounded-full bg-line" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate", hit?.group === "news" ? "font-sans" : "font-display tracking-wide uppercase")}>
                          {opt.label}
                        </span>
                        {(hit?.sublabel || hint || isRecent) && (
                          <span className="block truncate font-mono text-[11px] text-ink-3">
                            {isRecent ? "Recent search" : hit ? [hit.sublabel, relDate(hit.date)].filter(Boolean).join(" · ") : hint}
                          </span>
                        )}
                      </span>
                      {hit?.championship && <ChampionshipBadge code={hit.championship} />}
                      {hit?.external ? (
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-label="opens publisher site" />
                      ) : selected ? (
                        <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
        </div>

        <div className="hidden items-center gap-4 border-t-2 border-line-strong bg-sun-soft/40 px-4 py-2 text-[11px] font-bold text-ink-3 sm:flex">
          <span>
            <kbd className="text-ink-2">↑↓</kbd> navigate
          </span>
          <span>
            <kbd className="text-ink-2">↵</kbd> open
          </span>
          <span>
            <kbd className="text-ink-2">esc</kbd> close
          </span>
          <span className="ml-auto">News opens at the publisher</span>
        </div>
      </motion.div>
    </div>
  );
}
