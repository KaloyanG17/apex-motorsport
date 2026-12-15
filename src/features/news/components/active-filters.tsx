"use client";

import type { NewsFilter } from "@/contracts/news";
import { Chip, ChipGroup } from "@/components/ui";
import { CATEGORY_LABELS, SESSION_LABELS, type NewsFacets } from "../lib/types";

type Patch = (p: Partial<NewsFilter>) => void;

interface ChipDef {
  key: string;
  label: string;
  color?: string | null;
  remove: () => void;
}

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Removable chips for every active filter value + "Clear all". */
export function ActiveFilters({ filter, facets, onPatch, onClear }: { filter: NewsFilter; facets: NewsFacets; onPatch: Patch; onClear: () => void }) {
  const driver = new Map(facets.drivers.map((d) => [d.slug, d]));
  const team = new Map(facets.teams.map((t) => [t.slug, t]));
  const meeting = new Map(facets.meetings.map((m) => [m.slug, m]));
  const publisher = new Map(facets.publishers.map((p) => [p.slug, p]));
  const without = <T,>(xs: T[], x: T) => xs.filter((y) => y !== x);
  const mode = (m: "ANY" | "ALL", n: number) => (n > 1 ? (m === "ALL" ? " (all)" : " (any)") : "");

  const chips: ChipDef[] = [
    ...filter.championships.map((c) => ({ key: `c:${c}`, label: c, remove: () => onPatch({ championships: without(filter.championships, c) }) })),
    ...filter.drivers.map((s) => ({
      key: `d:${s}`,
      label: (driver.get(s)?.label ?? s) + mode(filter.driverMode, filter.drivers.length),
      color: driver.get(s)?.color,
      remove: () => onPatch({ drivers: without(filter.drivers, s) }),
    })),
    ...filter.teams.map((s) => ({
      key: `t:${s}`,
      label: (team.get(s)?.label ?? s) + mode(filter.teamMode, filter.teams.length),
      color: team.get(s)?.color,
      remove: () => onPatch({ teams: without(filter.teams, s) }),
    })),
    ...filter.meetings.map((s) => {
      const m = meeting.get(s);
      return {
        key: `m:${s}`,
        label: (m ? `${m.label} ${m.season}` : s) + mode(filter.meetingMode, filter.meetings.length),
        remove: () => onPatch({ meetings: without(filter.meetings, s) }),
      };
    }),
    ...filter.excludeDrivers.map((s) => ({ key: `xd:${s}`, label: `Not ${driver.get(s)?.label ?? s}`, color: driver.get(s)?.color, remove: () => onPatch({ excludeDrivers: without(filter.excludeDrivers, s) }) })),
    ...filter.excludeTeams.map((s) => ({ key: `xt:${s}`, label: `Not ${team.get(s)?.label ?? s}`, color: team.get(s)?.color, remove: () => onPatch({ excludeTeams: without(filter.excludeTeams, s) }) })),
    ...filter.categories.map((c) => ({ key: `cat:${c}`, label: CATEGORY_LABELS[c], remove: () => onPatch({ categories: without(filter.categories, c) }) })),
    ...filter.excludeCategories.map((c) => ({ key: `xcat:${c}`, label: `Not ${CATEGORY_LABELS[c]}`, remove: () => onPatch({ excludeCategories: without(filter.excludeCategories, c) }) })),
    ...filter.sessionTypes.map((s) => ({ key: `s:${s}`, label: SESSION_LABELS[s] ?? s, remove: () => onPatch({ sessionTypes: without(filter.sessionTypes, s) }) })),
    ...filter.publishers.map((s) => ({ key: `p:${s}`, label: publisher.get(s)?.name ?? s, remove: () => onPatch({ publishers: without(filter.publishers, s) }) })),
    ...(filter.from ? [{ key: "from", label: `From ${fmtDay(filter.from)}`, remove: () => onPatch({ from: undefined }) }] : []),
    ...(filter.to ? [{ key: "to", label: `Until ${fmtDay(filter.to)}`, remove: () => onPatch({ to: undefined }) }] : []),
    ...(filter.minRelevance > 0 ? [{ key: "rel", label: `Relevance ≥ ${Math.round(filter.minRelevance * 100)}%`, remove: () => onPatch({ minRelevance: 0 }) }] : []),
    ...(filter.q ? [{ key: "q", label: `“${filter.q}”`, remove: () => onPatch({ q: undefined }) }] : []),
  ];

  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ChipGroup label="Active filters" className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <Chip key={c.key} color={c.color} onRemove={c.remove} removeLabel={`Remove ${c.label}`} size="sm">
            {c.label}
          </Chip>
        ))}
      </ChipGroup>
      <button type="button" onClick={onClear} className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-3 underline-offset-4 hover:text-ink-1 hover:underline">
        Clear all
      </button>
    </div>
  );
}
