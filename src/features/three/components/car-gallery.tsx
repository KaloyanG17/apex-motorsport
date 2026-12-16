"use client";

import { useState } from "react";
import { Columns2, X } from "lucide-react";
import type { ChampionshipCode } from "@/contracts/common";
import type { TeamSummary } from "@/contracts/motorsport";
import { cn } from "@/lib/utils";
import { CarShowcase } from "../index";
import type { CarSpec } from "../lib/livery";
import { Picker, replaceQuery } from "./picker";

export interface CarGalleryProps {
  teams: TeamSummary[];
  specs: Record<string, CarSpec>;
  championship: ChampionshipCode;
  initialTeam?: string | null;
  initialCompare?: string | null;
}

const btn =
  "inline-flex h-9 items-center gap-2 border px-3 font-mono text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function CarGallery({ teams, specs, championship, initialTeam, initialCompare }: CarGalleryProps) {
  const has = (s?: string | null) => !!s && teams.some((t) => t.slug === s);
  const [selected, setSelected] = useState<string | null>(has(initialTeam) ? initialTeam! : (teams[0]?.slug ?? null));
  const [compare, setCompare] = useState<string | null>(has(initialCompare) && initialCompare !== initialTeam ? initialCompare! : null);
  const [comparing, setComparing] = useState(compare != null);
  const a = teams.find((t) => t.slug === selected) ?? null;
  const b = teams.find((t) => t.slug === compare) ?? null;

  const pick = (slug: string) => {
    if (comparing && slug !== selected) {
      setCompare(slug);
      replaceQuery({ compare: slug });
    } else if (!comparing) {
      setSelected(slug);
      replaceQuery({ team: slug });
    }
  };
  const toggleCompare = () => {
    if (comparing) {
      setComparing(false);
      setCompare(null);
      replaceQuery({ compare: null });
    } else {
      setComparing(true);
      const next = teams.find((t) => t.slug !== selected)?.slug ?? null;
      setCompare(next);
      replaceQuery({ compare: next });
    }
  };

  return (
    <div className="grid gap-6">
      <section aria-label="Car viewer" className={cn("grid gap-3", comparing && b && "xl:grid-cols-2")}>
        {a && specs[a.slug] && (
          <CarShowcase key={`a-${a.slug}`} team={a} spec={specs[a.slug]} championship={championship} syncGroup={comparing ? "car-compare" : undefined} />
        )}
        {comparing && b && specs[b.slug] && <CarShowcase key={`b-${b.slug}`} team={b} spec={specs[b.slug]} championship={championship} syncGroup="car-compare" />}
      </section>
      <section aria-label="Choose a team" className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <p className="-rotate-2 font-script text-2xl font-bold normal-case tracking-normal text-accent">
            {comparing ? "Pick livery B" : "Pick a team"} · {teams.length}
          </p>
          {teams.length > 1 && (
            <button type="button" onClick={toggleCompare} aria-pressed={comparing} className={cn(btn, comparing ? "border-accent text-ink-1" : "border-line text-ink-2 hover:border-line-strong hover:text-ink-1")}>
              {comparing ? <X className="h-3.5 w-3.5" aria-hidden /> : <Columns2 className="h-3.5 w-3.5" aria-hidden />}
              {comparing ? "Exit compare" : "Compare liveries"}
            </button>
          )}
        </div>
        <Picker
          label="Teams"
          selected={selected}
          secondary={comparing ? compare : null}
          onSelect={pick}
          items={teams.map((t) => ({ key: t.slug, title: t.name, color: t.primaryColor, meta: t.championship ?? championship }))}
        />
      </section>
    </div>
  );
}
