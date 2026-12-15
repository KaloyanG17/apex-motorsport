"use client";

import { cn } from "@/lib/utils";

export interface PickerItem {
  key: string;
  title: string;
  subtitle?: string | null;
  meta?: string | null;
  color: string;
  fixture?: boolean;
}

/** Dense, keyboard-friendly selection grid (radio semantics). */
export function Picker({
  items,
  selected,
  secondary,
  onSelect,
  label,
}: {
  items: PickerItem[];
  selected: string | null;
  secondary?: string | null;
  onSelect: (key: string) => void;
  label: string;
}) {
  return (
    <ul role="list" aria-label={label} className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
      {items.map((it) => {
        const isA = it.key === selected;
        const isB = it.key === secondary;
        return (
          <li key={it.key} className="bg-surface-1">
            <button
              type="button"
              onClick={() => onSelect(it.key)}
              aria-pressed={isA || isB}
              className={cn(
                "group relative flex w-full items-stretch gap-2 px-2.5 py-2 text-left transition-colors duration-150",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                isA || isB ? "bg-surface-3" : "hover:bg-surface-2",
              )}
            >
              <span className="w-0.5 shrink-0" style={{ backgroundColor: it.color }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  {it.meta && <span className="font-mono text-[11px] text-ink-3 tabular">{it.meta}</span>}
                  {it.fixture && <span className="font-mono text-[9px] uppercase text-fixture">fixture</span>}
                </span>
                <span className="block truncate font-display text-sm font-bold uppercase italic leading-tight text-ink-1">{it.title}</span>
                {it.subtitle && <span className="block truncate text-[11px] text-ink-3">{it.subtitle}</span>}
              </span>
              {(isA || isB) && (
                <span className="self-start font-mono text-[10px] font-semibold text-accent" aria-hidden>
                  {isA ? "A" : "B"}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function replaceQuery(updates: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(updates)) {
    if (v == null || v === "") url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  }
  window.history.replaceState(null, "", url);
}
