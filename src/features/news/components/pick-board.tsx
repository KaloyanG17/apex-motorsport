"use client";

import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import type { ChampionshipCode } from "@/contracts/common";
import type { MatchMode, NewsFilter } from "@/contracts/news";
import { Avatar, SegmentedControl } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { NewsFacets } from "../lib/types";

type Patch = (p: Partial<NewsFilter>) => void;
type Tab = "drivers" | "teams" | "races";

const SERIES: ChampionshipCode[] = ["F1", "F2", "F3"];
const SERIES_BG: Record<ChampionshipCode, string> = { F1: "bg-f1", F2: "bg-f2", F3: "bg-f3" };
const MODE_OPTIONS = [
  { value: "ANY" as MatchMode, label: "Any of them", description: "Stories about at least one pick" },
  { value: "ALL" as MatchMode, label: "All together", description: "Stories that mention every pick" },
];

const WIDE = "(min-width: 40rem)";
/** Phones start with the board folded; wider screens start with it open. */
function useIsWide() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

const noopSubscribe = () => () => {};

const toggle = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
const nf = new Intl.NumberFormat("en-GB");
const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Visual multi-pick board: every driver, team and race as a tile. Click a tile to add it to the
 * filter, click again to drop it — picks accumulate, so several drivers (or races) can be combined.
 */
export function PickBoard({ filter, facets, onPatch }: { filter: NewsFilter; facets: NewsFacets; onPatch: Patch }) {
  // null until the user toggles: then CSS decides the first paint (folded below sm), so there is no flash on load.
  const [choice, setChoice] = useState<boolean | null>(null);
  const wide = useIsWide();
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const open = choice ?? wide;
  // Before hydration the server can't know the screen size, so CSS picks the label and fold state.
  const cssDriven = choice === null && !hydrated;
  const [tab, setTab] = useState<Tab>("drivers");
  const [series, setSeries] = useState<ChampionshipCode>(filter.championships[0] ?? "F1");
  const [seasonPick, setSeasonPick] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const boardId = useId();

  const q = query.trim().toLowerCase();
  const matches = (...xs: (string | null | undefined)[]) => !q || xs.some((x) => x?.toLowerCase().includes(q));

  const drivers = useMemo(
    () => facets.drivers.filter((d) => (d.championship ?? "F1") === series).sort((a, b) => b.count - a.count || a.lastName.localeCompare(b.lastName)),
    [facets.drivers, series],
  );
  const teams = useMemo(
    () => facets.teams.filter((t) => (t.championship ?? "F1") === series).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    [facets.teams, series],
  );
  const seasons = useMemo(
    () => [...new Set(facets.meetings.filter((m) => m.championship === series).map((m) => m.season))].sort((a, b) => b - a),
    [facets.meetings, series],
  );
  const season = seasonPick !== null && seasons.includes(seasonPick) ? seasonPick : seasons[0];
  const races = useMemo(
    () => facets.meetings.filter((m) => m.championship === series && m.season === season).sort((a, b) => a.round - b.round),
    [facets.meetings, series, season],
  );

  const counts: Record<Tab, number> = { drivers: filter.drivers.length, teams: filter.teams.length, races: filter.meetings.length };
  const total = counts.drivers + counts.teams + counts.races;

  const pickDriver = (slug: string) => onPatch({ drivers: toggle(filter.drivers, slug), excludeDrivers: filter.excludeDrivers.filter((x) => x !== slug) });
  const pickTeam = (slug: string) => onPatch({ teams: toggle(filter.teams, slug), excludeTeams: filter.excludeTeams.filter((x) => x !== slug) });
  const pickRace = (slug: string) => onPatch({ meetings: toggle(filter.meetings, slug) });

  const clearTab = () => onPatch(tab === "drivers" ? { drivers: [] } : tab === "teams" ? { teams: [] } : { meetings: [] });
  const mode = tab === "drivers" ? filter.driverMode : tab === "teams" ? filter.teamMode : filter.meetingMode;
  const setMode = (v: MatchMode) => onPatch(tab === "drivers" ? { driverMode: v } : tab === "teams" ? { teamMode: v } : { meetingMode: v });

  const tabLabel: Record<Tab, string> = { drivers: "Drivers", teams: "Teams", races: "Races" };

  return (
    <section aria-labelledby={`${boardId}-h`} className="sticker overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b-2 border-line-strong bg-sun-soft/60 px-4 py-3">
        <div className="mr-auto">
          <p className="font-script text-lg leading-none text-accent">tap to pick, tap again to drop</p>
          <h2 id={`${boardId}-h`} className="font-display text-xl text-ink-1 uppercase">
            Pick your grid
            {total > 0 && <span className="ml-2 align-middle rounded-full bg-[#101421] px-2 py-0.5 font-sans text-xs font-extrabold text-white">{total} picked</span>}
          </h2>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${boardId}-body`}
          onClick={() => setChoice(!open)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-line-strong bg-surface-1 px-3 text-[13px] font-extrabold text-ink-1 shadow-[var(--shadow-sticker-sm)] hover:bg-sun"
        >
          {cssDriven ? (
            <>
              <span className="sm:hidden">Show board</span>
              <span className="hidden sm:inline">Hide board</span>
            </>
          ) : open ? (
            "Hide board"
          ) : (
            "Show board"
          )}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-200", cssDriven ? "sm:rotate-180" : open && "rotate-180")} />
        </button>
      </div>

      {(open || cssDriven) && (
        <div id={`${boardId}-body`} className={cn("flex-col gap-4 p-4", cssDriven ? "hidden sm:flex" : "flex")}>
          {/* what to pick + which series */}
          <div className="flex flex-wrap items-center gap-3">
            <div role="tablist" aria-label="What to pick" className="flex flex-wrap gap-2">
              {(Object.keys(tabLabel) as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  aria-controls={`${boardId}-grid`}
                  onClick={() => setTab(t)}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full border-2 border-line-strong px-4 font-display text-sm uppercase transition-colors",
                    tab === t ? "bg-[#101421] text-white" : "bg-surface-1 text-ink-1 hover:bg-sun-soft",
                  )}
                >
                  {tabLabel[t]}
                  {counts[t] > 0 && (
                    <span className={cn("rounded-full px-1.5 font-sans text-[11px] font-extrabold", tab === t ? "bg-sun text-[#101421]" : "bg-[#101421] text-white")}>{counts[t]}</span>
                  )}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Series" className="flex gap-1.5 sm:ml-auto">
              {SERIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={series === c}
                  onClick={() => setSeries(c)}
                  className={cn(
                    "h-9 rounded-full border-2 border-line-strong px-3 text-[13px] font-extrabold transition-colors",
                    series === c ? cn(SERIES_BG[c], "text-white shadow-[var(--shadow-sticker-sm)]") : "bg-surface-1 text-ink-2 hover:text-ink-1",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
              <span className="sr-only">Find on the board</span>
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tab === "races" ? "Find a race or circuit…" : tab === "teams" ? "Find a team…" : "Find a driver or team…"}
                className="h-9 w-full rounded-full border-2 border-line-strong bg-surface-0 pl-9 pr-3 text-sm font-semibold text-ink-1 placeholder:text-ink-3 focus:outline-3 focus:outline-offset-2 focus:outline-accent"
              />
            </label>
            {tab === "races" && seasons.length > 1 && (
              <div role="group" aria-label="Season" className="flex gap-1.5">
                {seasons.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={season === s}
                    onClick={() => setSeasonPick(s)}
                    className={cn(
                      "h-9 rounded-full border-2 border-line-strong px-3 text-[13px] font-extrabold tabular",
                      season === s ? "bg-sky text-[#101421]" : "bg-surface-1 text-ink-2 hover:text-ink-1",
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {counts[tab] > 1 && <SegmentedControl size="sm" label="Match mode" options={MODE_OPTIONS} value={mode} onChange={setMode} />}
            {counts[tab] > 0 && (
              <button type="button" onClick={clearTab} className="inline-flex h-9 items-center gap-1 rounded-full px-2 text-[13px] font-bold text-ink-3 hover:text-accent">
                <X aria-hidden className="size-3.5" /> Clear {counts[tab]} {tabLabel[tab].toLowerCase()}
              </button>
            )}
          </div>

          <div id={`${boardId}-grid`} role="tabpanel" aria-label={`${series} ${tabLabel[tab]}`}>
            {tab === "drivers" && (
              <Grid empty={drivers.length === 0} className="grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
                {drivers
                  .filter((d) => matches(d.label, d.teamName))
                  .map((d) => {
                    const on = filter.drivers.includes(d.slug);
                    return (
                      <Tile key={d.slug} on={on} onClick={() => pickDriver(d.slug)} label={`${d.label}${d.teamName ? `, ${d.teamName}` : ""}`} className="flex-col items-center px-2 pt-3 pb-2.5 text-center">
                        <Avatar name={d.label} src={d.imageUrl} color={d.color} size="lg" shape="circle" />
                        <span className="mt-2 block font-script text-[15px] leading-none text-ink-2">{d.firstName}</span>
                        <span className="block w-full truncate font-display text-sm leading-tight text-ink-1 uppercase">{d.lastName}</span>
                        <span className="mt-1 flex max-w-full items-center gap-1 text-[11px] font-semibold text-ink-3">
                          {d.color && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: d.color }} />}
                          <span className="truncate">{d.teamName ?? "—"}</span>
                        </span>
                        <Count n={d.count} />
                      </Tile>
                    );
                  })}
              </Grid>
            )}

            {tab === "teams" && (
              <Grid empty={teams.length === 0} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                {teams
                  .filter((t) => matches(t.label))
                  .map((t) => {
                    const on = filter.teams.includes(t.slug);
                    return (
                      <Tile key={t.slug} on={on} onClick={() => pickTeam(t.slug)} label={t.label} className="items-center gap-3 p-3">
                        <span aria-hidden className="h-10 w-2 shrink-0 rounded-full border-2 border-line-strong" style={{ backgroundColor: t.color ?? "var(--color-surface-3)" }} />
                        <span className="min-w-0 flex-1 text-left">
                          <span className="block truncate font-display text-sm text-ink-1 uppercase">{t.label}</span>
                          <Count n={t.count} inline />
                        </span>
                      </Tile>
                    );
                  })}
              </Grid>
            )}

            {tab === "races" && (
              <Grid empty={races.length === 0} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {races
                  .filter((m) => matches(m.label, m.circuit, m.location))
                  .map((m) => {
                    const on = filter.meetings.includes(m.slug);
                    return (
                      <Tile key={m.slug} on={on} onClick={() => pickRace(m.slug)} label={`${m.label} ${m.season}, round ${m.round}`} className="items-start gap-2.5 p-3">
                        <span aria-hidden className="font-poster text-2xl leading-none text-ink-1 tabular">{m.round}</span>
                        <span className="min-w-0 flex-1 text-left">
                          <span className="block font-display text-[13px] leading-tight text-ink-1 uppercase">{m.label.replace(/ Grand Prix$/, " GP")}</span>
                          <span className="mt-0.5 block truncate text-[11px] font-semibold text-ink-3">
                            {dayFmt.format(new Date(m.startDate))}
                            {m.location ? ` · ${m.location.split(",")[0]}` : ""}
                          </span>
                          <Count n={m.count} inline />
                        </span>
                      </Tile>
                    );
                  })}
              </Grid>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Grid({ empty, className, children }: { empty: boolean; className: string; children: React.ReactNode }) {
  if (empty) return <p className="py-6 text-center text-sm text-ink-3">Nothing to pick in this series yet.</p>;
  return <ul className={cn("grid gap-3", className)}>{children}</ul>;
}

function Tile({ on, onClick, label, className, children }: { on: boolean; onClick: () => void; label: string; className?: string; children: React.ReactNode }) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
        onClick={onClick}
        className={cn(
          "relative flex h-full w-full rounded-[16px] border-2 border-line-strong transition-[transform,background-color,box-shadow] duration-200 ease-[var(--ease-bounce)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent",
          on
            ? "-translate-y-0.5 -rotate-1 bg-sun shadow-[var(--shadow-sticker)]"
            : "bg-surface-1 hover:-translate-y-0.5 hover:bg-sun-soft hover:shadow-[var(--shadow-sticker-sm)]",
          className,
        )}
      >
        {children}
        <span
          aria-hidden
          className={cn(
            "absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border-2 border-line-strong bg-[#101421] text-white transition-[transform,opacity] duration-200 ease-[var(--ease-bounce)]",
            on ? "scale-100 opacity-100" : "scale-50 opacity-0",
          )}
        >
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      </button>
    </li>
  );
}

function Count({ n, inline }: { n: number; inline?: boolean }) {
  return (
    <span className={cn("text-[11px] font-bold text-ink-3 tabular", inline ? "mt-0.5 block" : "mt-0.5")}>
      {n > 0 ? `${nf.format(n)} ${n === 1 ? "story" : "stories"}` : "no stories yet"}
    </span>
  );
}
