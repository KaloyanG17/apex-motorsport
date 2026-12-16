"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
}

export type FilterControl =
  | { kind: "select"; param: string; label: string; allLabel: string; options: FilterOption[] }
  | { kind: "pills"; param: string; label: string; options: FilterOption[]; defaultValue: string };

/**
 * URL-synced filter bar for index pages: debounced text search (`?q=`), dropdown facets and pill toggles.
 * Every change does `router.replace` with the other params kept, so filtered views are shareable and
 * server-rendered. Must render under <Suspense> (reads search params).
 */
export function FilterBar({
  searchPlaceholder,
  controls = [],
  resultLabel,
  className,
}: {
  searchPlaceholder: string;
  controls?: FilterControl[];
  /** e.g. "12 of 22 drivers" — announced politely */
  resultLabel?: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const urlQ = params.get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the box in sync when the URL changes from elsewhere (back/forward, clear all).
  const lastUrlQ = useRef(urlQ);
  useEffect(() => {
    if (lastUrlQ.current !== urlQ) {
      lastUrlQ.current = urlQ;
      setQ(urlQ);
    }
  }, [urlQ]);

  const push = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const onQ = (v: string) => {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      lastUrlQ.current = v.trim();
      push({ q: v.trim() || null });
    }, 250);
  };
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const active: { param: string; label: string }[] = [];
  if (urlQ) active.push({ param: "q", label: `“${urlQ}”` });
  for (const c of controls) {
    const v = params.get(c.param);
    if (!v || (c.kind === "pills" && v === c.defaultValue)) continue;
    const opt = c.options.find((o) => o.value === v);
    active.push({ param: c.param, label: `${c.label}: ${opt?.label ?? v}` });
  }

  return (
    <div className={cn("sticker mt-6 flex flex-col gap-3 p-3 md:p-4", className)} aria-busy={pending || undefined}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-line-strong bg-surface-0 pr-2 pl-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-accent">
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun text-[#101421]">
            <Search className="size-4" />
          </span>
          <span className="sr-only">{searchPlaceholder}</span>
          <input
            type="search"
            value={q}
            onChange={(e) => onQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && q) {
                e.preventDefault();
                onQ("");
              }
            }}
            placeholder={searchPlaceholder}
            maxLength={60}
            autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-ink-1 focus:outline-none"
          />
          {q && (
            <button
              type="button"
              onClick={() => onQ("")}
              aria-label="Clear search"
              className="flex size-8 items-center justify-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-ink-1"
            >
              <X className="size-4" />
            </button>
          )}
        </label>

        <div className="flex flex-wrap items-center gap-2">
          {controls.map((c) =>
            c.kind === "select" ? (
              <label key={c.param} className="relative">
                <span className="sr-only">{c.label}</span>
                <select
                  value={params.get(c.param) ?? ""}
                  onChange={(e) => push({ [c.param]: e.target.value || null })}
                  className={cn(
                    "h-12 max-w-[15rem] appearance-none rounded-full border-2 border-line-strong pr-9 pl-4 text-sm font-bold text-ink-1 focus:outline-3 focus:outline-offset-2 focus:outline-accent",
                    params.get(c.param) ? "bg-sun-soft text-[#101421]" : "bg-surface-1",
                  )}
                >
                  <option value="">{c.allLabel}</option>
                  {c.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                      {o.count != null ? ` (${o.count})` : ""}
                    </option>
                  ))}
                </select>
                <span aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs text-ink-2">
                  ▼
                </span>
              </label>
            ) : (
              <div key={c.param} role="radiogroup" aria-label={c.label} className="flex items-center gap-1 rounded-full border-2 border-line-strong bg-surface-0 p-1">
                {c.options.map((o) => {
                  const cur = params.get(c.param) ?? c.defaultValue;
                  const on = cur === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => push({ [c.param]: o.value === c.defaultValue ? null : o.value })}
                      className={cn(
                        "h-9 rounded-full px-3.5 text-[13px] font-extrabold transition-colors",
                        on ? "bg-[#101421] text-white" : "text-ink-2 hover:bg-surface-2 hover:text-ink-1",
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            ),
          )}
        </div>
      </div>

      {(active.length > 0 || resultLabel) && (
        <div className="flex flex-wrap items-center gap-2 px-1">
          {resultLabel && (
            <p className="mr-1 text-[13px] font-bold text-ink-2" aria-live="polite">
              {resultLabel}
            </p>
          )}
          {active.map((a) => (
            <button
              key={a.param}
              type="button"
              onClick={() => {
                if (a.param === "q") onQ("");
                else push({ [a.param]: null });
              }}
              className="group inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-line-strong bg-sky pr-2 pl-3 text-[12px] font-bold text-[#101421] hover:bg-salmon"
              aria-label={`Remove filter ${a.label}`}
            >
              {a.label}
              <X className="size-3.5" aria-hidden />
            </button>
          ))}
          {active.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                lastUrlQ.current = "";
                push(Object.fromEntries([["q", null], ...controls.map((c) => [c.param, null])]));
              }}
              className="text-[12px] font-extrabold text-ink-1 underline decoration-2 decoration-accent underline-offset-4 hover:text-accent"
            >
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  );
}
