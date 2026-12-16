"use client";

import { useId, useMemo } from "react";
import type { ChampionshipCode } from "@/contracts/common";
import { NEWS_CATEGORIES, SESSION_TYPES, type MatchMode, type NewsCategory, type NewsFilter } from "@/contracts/news";
import { ChampionshipBadge, MultiSelect, SegmentedControl, type SelectItem } from "@/components/ui";
import { cn } from "@/lib/utils";
import { CATEGORY_LABELS, SESSION_LABELS, type NewsFacets } from "../lib/types";

type Patch = (p: Partial<NewsFilter>) => void;

const MODE_OPTIONS = [
  { value: "ANY" as MatchMode, label: "Any", description: "Match at least one selected" },
  { value: "ALL" as MatchMode, label: "All", description: "Must match every selected" },
];

function Section({ title, aside, children, className }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("border-t-2 border-dashed border-line pt-4", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 id={id} className="font-display text-base text-ink-1 uppercase">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function ToggleButton({ pressed, onClick, children, tone }: { pressed: boolean; onClick: () => void; children: React.ReactNode; tone?: "exclude" }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-line-strong px-3 text-[13px] font-bold transition-[transform,background-color] duration-200 ease-[var(--ease-bounce)]",
        pressed
          ? tone === "exclude"
            ? "bg-salmon text-[#101421] line-through decoration-2"
            : "bg-sun text-[#101421] shadow-[-2px_2px_0_0_var(--color-line-strong)]"
          : "bg-surface-1 text-ink-2 hover:-translate-y-0.5 hover:text-ink-1",
      )}
    >
      {children}
    </button>
  );
}

const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

/** Event-handler helper (kept outside render for purity). */
function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

/** `YYYY-MM-DD` for a date input from an ISO datetime filter bound. */
const dayOf = (iso?: string) => (iso ? iso.slice(0, 10) : "");

export function FilterPanel({ filter, facets, onPatch }: { filter: NewsFilter; facets: NewsFacets; onPatch: Patch }) {
  const champCount = new Map(facets.championships.map((c) => [c.code, c.count]));
  const catCount = new Map(facets.categories.map((c) => [c.category, c.count]));

  const driverItems = useMemo<SelectItem[]>(
    () =>
      facets.drivers.map((d) => ({
        value: d.slug,
        label: d.label,
        sublabel: [d.teamName, `${d.count} article${d.count === 1 ? "" : "s"}`].filter(Boolean).join(" · "),
        imageUrl: d.imageUrl,
        color: d.color,
        group: d.championship ? `${d.championship} drivers` : "Other drivers",
        keywords: [d.lastName, d.teamName ?? ""],
      })),
    [facets.drivers],
  );
  const teamItems = useMemo<SelectItem[]>(
    () =>
      facets.teams.map((t) => ({
        value: t.slug,
        label: t.label,
        sublabel: `${t.count} article${t.count === 1 ? "" : "s"}`,
        imageUrl: t.logoUrl ?? undefined,
        color: t.color,
        group: t.championship ? `${t.championship} teams` : "Other teams",
      })),
    [facets.teams],
  );
  const meetingItems = useMemo<SelectItem[]>(
    () =>
      facets.meetings.map((m) => ({
        value: m.slug,
        label: `${m.label} ${m.season}`,
        sublabel: [m.circuit, m.location, `Round ${m.round}`, m.count ? `${m.count} articles` : null].filter(Boolean).join(" · "),
        group: `${m.championship} · ${m.season}`,
        keywords: [m.circuit ?? "", m.location ?? ""],
      })),
    [facets.meetings],
  );
  const publisherItems = useMemo<SelectItem[]>(
    () =>
      facets.publishers.map((p) => ({
        value: p.slug,
        label: p.name,
        sublabel: `${new URL(p.homepage).hostname.replace(/^www\./, "")}${new URL(p.homepage).pathname.replace(/\/$/, "")} · ${p.count} articles`,
      })),
    [facets.publishers],
  );

  const without = (items: SelectItem[], excluded: string[]) => items.map((i) => (excluded.includes(i.value) ? { ...i, disabled: true } : i));

  const cycleCategory = (c: NewsCategory) => {
    if (filter.categories.includes(c)) onPatch({ categories: filter.categories.filter((x) => x !== c), excludeCategories: [...filter.excludeCategories, c] });
    else if (filter.excludeCategories.includes(c)) onPatch({ excludeCategories: filter.excludeCategories.filter((x) => x !== c) });
    else onPatch({ categories: [...filter.categories, c] });
  };

  const setPreset = (hours: number | null) => {
    if (hours === null) return onPatch({ from: undefined, to: undefined });
    onPatch({ from: hoursAgoIso(hours), to: undefined });
  };

  const relPct = Math.round(filter.minRelevance * 100);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-ink-3">
        Within a group, <strong className="text-ink-2">Any</strong> matches at least one selection and{" "}
        <strong className="text-ink-2">All</strong> requires every one. Groups combine with AND. Exclusions always win.
      </p>

      <Section title="Championship">
        <div className="flex flex-wrap gap-2">
          {(["F1", "F2", "F3"] as ChampionshipCode[]).map((c) => (
            <ToggleButton key={c} pressed={filter.championships.includes(c)} onClick={() => onPatch({ championships: toggle(filter.championships, c) })}>
              <ChampionshipBadge code={c} />
              <span className="tabular text-ink-3">{champCount.get(c) ?? 0}</span>
            </ToggleButton>
          ))}
        </div>
      </Section>

      <Section
        title="Drivers"
        aside={<SegmentedControl size="sm" label="Driver match mode" options={MODE_OPTIONS} value={filter.driverMode} onChange={(v) => onPatch({ driverMode: v })} />}
      >
        <MultiSelect
          label="Drivers"
          placeholder="Search drivers…"
          items={without(driverItems, filter.excludeDrivers)}
          value={filter.drivers}
          onChange={(v) => onPatch({ drivers: v })}
        />
        <MultiSelect
          className="mt-3"
          label="Exclude drivers"
          placeholder="Hide stories about…"
          items={without(driverItems, filter.drivers)}
          value={filter.excludeDrivers}
          onChange={(v) => onPatch({ excludeDrivers: v })}
        />
      </Section>

      <Section
        title="Teams"
        aside={<SegmentedControl size="sm" label="Team match mode" options={MODE_OPTIONS} value={filter.teamMode} onChange={(v) => onPatch({ teamMode: v })} />}
      >
        <MultiSelect label="Teams" placeholder="Search teams…" items={without(teamItems, filter.excludeTeams)} value={filter.teams} onChange={(v) => onPatch({ teams: v })} />
        <MultiSelect
          className="mt-3"
          label="Exclude teams"
          placeholder="Hide stories about…"
          items={without(teamItems, filter.teams)}
          value={filter.excludeTeams}
          onChange={(v) => onPatch({ excludeTeams: v })}
        />
      </Section>

      <Section
        title="Races"
        aside={<SegmentedControl size="sm" label="Race match mode" options={MODE_OPTIONS} value={filter.meetingMode} onChange={(v) => onPatch({ meetingMode: v })} />}
      >
        <MultiSelect label="Races" placeholder="Search races, circuits, cities…" items={meetingItems} value={filter.meetings} onChange={(v) => onPatch({ meetings: v })} />
      </Section>

      <Section title="Topics" aside={<span className="type-meta">Click: include → exclude → off</span>}>
        <div className="flex flex-wrap gap-2">
          {NEWS_CATEGORIES.map((c) => {
            const inc = filter.categories.includes(c);
            const exc = filter.excludeCategories.includes(c);
            return (
              <ToggleButton key={c} pressed={inc || exc} tone={exc ? "exclude" : undefined} onClick={() => cycleCategory(c)}>
                <span className="sr-only">{inc ? "Included: " : exc ? "Excluded: " : ""}</span>
                {CATEGORY_LABELS[c]}
                <span className="tabular text-ink-3">{catCount.get(c) ?? 0}</span>
              </ToggleButton>
            );
          })}
        </div>
      </Section>

      <Section title="Session">
        <div className="flex flex-wrap gap-2">
          {SESSION_TYPES.map((s) => (
            <ToggleButton key={s} pressed={filter.sessionTypes.includes(s)} onClick={() => onPatch({ sessionTypes: toggle(filter.sessionTypes, s) })}>
              {SESSION_LABELS[s]}
            </ToggleButton>
          ))}
        </div>
      </Section>

      <Section title="Date">
        <div className="flex flex-wrap gap-2">
          {[
            ["24h", 24],
            ["3 days", 72],
            ["7 days", 168],
            ["30 days", 720],
          ].map(([label, h]) => (
            <ToggleButton key={label} pressed={false} onClick={() => setPreset(h as number)}>
              Last {label}
            </ToggleButton>
          ))}
          {(filter.from || filter.to) && (
            <ToggleButton pressed={false} onClick={() => setPreset(null)}>
              Any time
            </ToggleButton>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-extrabold text-ink-1">From</span>
            <input
              type="date"
              value={dayOf(filter.from)}
              max={dayOf(filter.to) || undefined}
              onChange={(e) => onPatch({ from: e.target.value ? `${e.target.value}T00:00:00.000Z` : undefined })}
              className="h-10 rounded-full border-2 border-line-strong bg-surface-0 px-3 text-sm font-semibold text-ink-1"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-extrabold text-ink-1">To</span>
            <input
              type="date"
              value={dayOf(filter.to)}
              min={dayOf(filter.from) || undefined}
              onChange={(e) => onPatch({ to: e.target.value ? `${e.target.value}T23:59:59.999Z` : undefined })}
              className="h-10 rounded-full border-2 border-line-strong bg-surface-0 px-3 text-sm font-semibold text-ink-1"
            />
          </label>
        </div>
      </Section>

      <Section title="Publishers">
        <MultiSelect label="Publishers" hideLabel placeholder="All publishers" items={publisherItems} value={filter.publishers} onChange={(v) => onPatch({ publishers: v })} />
      </Section>

      <Section title="Relevance" aside={<span className="type-data text-ink-1">{relPct === 0 ? "Any" : `≥ ${relPct}%`}</span>}>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={filter.minRelevance}
          onChange={(e) => onPatch({ minRelevance: Number(e.target.value) })}
          aria-label="Minimum relevance"
          aria-valuetext={relPct === 0 ? "Any relevance" : `At least ${relPct} percent`}
          className="w-full accent-[var(--color-accent)]"
        />
        <p className="mt-1.5 text-xs text-ink-3">
          How confidently a story is about your selected drivers, teams, races or series. Headline mentions score highest; passing mentions lowest.
        </p>
      </Section>
    </div>
  );
}
