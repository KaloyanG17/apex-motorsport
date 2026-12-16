import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, Skeleton, UnavailableState } from "@/components/ui/primitives";
import { cn, slugify } from "@/lib/utils";
import { getCircuitLayout, type CircuitLayout } from "@/features/live/server";
import { OPENF1_CIRCUITS, circuitKeyFor } from "@/features/live/lib/circuits";
import { listCircuitsWithLayouts } from "@/features/three/server";
import { CircuitScene } from "@/features/three";
import { ExperienceHeader, PageFrame, one, type SearchParams } from "../_components/shell";

export const metadata: Metadata = {
  title: "Circuit explorer · 3D Experience",
  description: "3D circuit layouts derived from OpenF1 car position data.",
};

export default function CircuitsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <PageFrame>
      <ExperienceHeader
        eyebrow="3D · Circuits"
        title="Circuit explorer"
        intro="Layouts are derived from OpenF1 location data — the recorded x/y/z position of a car over one clean lap — then smoothed and annotated with sectors, approximate turn markers and DRS zones. They are representative, not official track maps."
      />
      <Suspense fallback={<Skeleton className="aspect-[16/9] w-full" />}>
        <CircuitsContent searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}

interface Entry {
  slug: string;
  name: string;
  stored: boolean;
  detail: string | null;
}

async function CircuitsContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const stored = await listCircuitsWithLayouts();
  const storedKeys = new Set(stored.map((c) => circuitKeyFor(c)).filter((k): k is number => k != null));
  const entries: Entry[] = [
    ...stored.map((c) => ({ slug: c.slug, name: c.name, stored: true, detail: c.validFrom ? `Layout ${c.validFrom}` : c.country })),
    ...OPENF1_CIRCUITS.filter((c) => !storedKeys.has(c.circuitKey)).map((c) => ({ slug: slugify(c.shortName), name: c.shortName, stored: false, detail: "Derived on request" })),
  ];
  const selected = one(sp.circuit) ?? stored[0]?.slug ?? null;

  let layout: CircuitLayout | null = null;
  let failed = false;
  if (selected) {
    try {
      layout = await getCircuitLayout(selected);
    } catch {
      failed = true;
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section aria-label="Circuit viewer" className="min-w-0">
        {!selected ? (
          <EmptyState
            title="No stored layouts yet"
            description="No circuit layouts have been derived and stored yet. Layouts are built from OpenF1 location data (a car's recorded position over a lap). Pick a circuit from the list to derive one on request — this needs the OpenF1 historical API to be reachable."
          />
        ) : failed ? (
          <UnavailableState what="Circuit layout" reason="The OpenF1 provider couldn't be reached to derive this layout. Please try again later." />
        ) : !layout ? (
          <EmptyState
            title="Layout not available"
            description="We couldn't derive a layout for this circuit: OpenF1 has no usable location data for a recent session here (OpenF1 covers F1 sessions from 2023 onward)."
          />
        ) : (
          <CircuitScene layout={layout} />
        )}
      </section>
      <aside aria-label="Circuits">
        <p className="mb-2 -rotate-2 font-script text-2xl font-bold normal-case tracking-normal text-accent">Circuits · {entries.length}</p>
        <ul className="grid max-h-[70vh] gap-px overflow-y-auto border border-line bg-line">
          {entries.map((e) => {
            const active = e.slug === selected;
            return (
              <li key={e.slug} className="bg-surface-1">
                <Link
                  href={`/experience/circuits?circuit=${encodeURIComponent(e.slug)}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between gap-2 px-3 py-2 transition-colors",
                    active ? "bg-surface-3 shadow-[inset_2px_0_0_var(--color-accent)]" : "hover:bg-surface-2",
                  )}
                >
                  <span className="truncate font-display text-sm font-bold uppercase text-ink-1">{e.name}</span>
                  <span className={cn("shrink-0 font-mono text-[10px] uppercase", e.stored ? "text-ok" : "text-ink-3")}>{e.stored ? "Stored" : (e.detail ?? "")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
