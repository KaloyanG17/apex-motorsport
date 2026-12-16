"use client";

import { useState } from "react";
import { Columns2, X } from "lucide-react";
import type { DriverSummary } from "@/contracts/motorsport";
import { cn } from "@/lib/utils";
import { HelmetShowcase } from "../index";
import type { HelmetSpec } from "../lib/livery";
import type { DriverSeasonStats } from "./driver-overlay";
import { Picker, replaceQuery } from "./picker";

export interface HelmetGalleryProps {
  drivers: DriverSummary[];
  specs: Record<string, HelmetSpec>;
  stats: Record<string, DriverSeasonStats>;
  initialDriver?: string | null;
  initialCompare?: string | null;
}

const btn =
  "inline-flex h-9 items-center gap-2 border px-3 font-mono text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function HelmetGallery({ drivers, specs, stats, initialDriver, initialCompare }: HelmetGalleryProps) {
  const has = (s?: string | null) => !!s && drivers.some((d) => d.slug === s);
  const [selected, setSelected] = useState<string | null>(has(initialDriver) ? initialDriver! : (drivers[0]?.slug ?? null));
  const [compare, setCompare] = useState<string | null>(has(initialCompare) && initialCompare !== initialDriver ? initialCompare! : null);
  const [comparing, setComparing] = useState(compare != null);

  const a = drivers.find((d) => d.slug === selected) ?? null;
  const b = drivers.find((d) => d.slug === compare) ?? null;

  const pick = (slug: string) => {
    if (comparing && slug !== selected) {
      setCompare(slug);
      replaceQuery({ compare: slug });
    } else if (!comparing) {
      setSelected(slug);
      replaceQuery({ driver: slug });
    }
  };

  const toggleCompare = () => {
    if (comparing) {
      setComparing(false);
      setCompare(null);
      replaceQuery({ compare: null });
    } else {
      setComparing(true);
      const next = drivers.find((d) => d.slug !== selected)?.slug ?? null;
      setCompare(next);
      replaceQuery({ compare: next });
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-label="Helmet viewer" className="min-w-0">
        <div className={cn("grid gap-3", comparing && b && "md:grid-cols-2")}>
          {a && specs[a.slug] && (
            <HelmetShowcase key={`a-${a.slug}`} driver={a} spec={specs[a.slug]} stats={stats[a.slug]} syncGroup={comparing ? "helmet-compare" : undefined} minimal={comparing} />
          )}
          {comparing && b && specs[b.slug] && (
            <HelmetShowcase key={`b-${b.slug}`} driver={b} spec={specs[b.slug]} stats={stats[b.slug]} syncGroup="helmet-compare" minimal />
          )}
        </div>
        {comparing && a && b && (
          <p className="mt-2 font-mono text-[11px] text-ink-3">
            Comparing <span className="text-ink-1">{a.lastName}</span> (A) and <span className="text-ink-1">{b.lastName}</span> (B) — rotation is synced. Both are representative designs in team colours.
          </p>
        )}
      </section>

      <aside aria-label="Choose a driver" className="grid content-start gap-3">
        <div className="flex items-center justify-between gap-2">
          <p className="-rotate-2 font-script text-2xl font-bold normal-case tracking-normal text-accent">
            {comparing ? "Pick driver B" : "Pick a driver"} · {drivers.length}
          </p>
          {drivers.length > 1 && (
            <button type="button" onClick={toggleCompare} aria-pressed={comparing} className={cn(btn, comparing ? "border-accent text-ink-1" : "border-line text-ink-2 hover:border-line-strong hover:text-ink-1")}>
              {comparing ? <X className="h-3.5 w-3.5" aria-hidden /> : <Columns2 className="h-3.5 w-3.5" aria-hidden />}
              {comparing ? "Exit compare" : "Compare two"}
            </button>
          )}
        </div>
        <Picker
          label="Drivers"
          selected={selected}
          secondary={comparing ? compare : null}
          onSelect={pick}
          items={drivers.map((d) => ({
            key: d.slug,
            title: d.lastName,
            subtitle: d.team?.name ?? null,
            meta: d.carNumber != null ? `#${d.carNumber}` : d.code,
            color: d.team?.primaryColor ?? "var(--color-line-strong)",
            fixture: d.provenance.isFixture,
          }))}
        />
      </aside>
    </div>
  );
}
