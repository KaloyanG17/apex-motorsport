import type { DriverSummary, TeamSummary } from "@/contracts/motorsport";
import { cn } from "@/lib/utils";

export interface DriverSeasonStats {
  season: number;
  position: number | null;
  points: number | null;
  wins: number | null;
}

const champClass = { F1: "bg-f1 text-white", F2: "bg-f2 text-[#101421]", F3: "bg-f3 text-[#101421]" } as const;

/** Broadcast-style name plate shown over a showcase. Only renders real data; missing stats are omitted. */
export function DriverOverlay({ driver, stats, className }: { driver: DriverSummary; stats?: DriverSeasonStats | null; className?: string }) {
  const color = driver.team?.primaryColor ?? "var(--color-line-strong)";
  return (
    <div className={cn("pointer-events-none flex max-w-[min(22rem,70%)] items-stretch gap-3", className)}>
      <span className="w-1 shrink-0" style={{ backgroundColor: color }} aria-hidden />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {driver.championship && (
            <span className={cn("inline-flex h-5 items-center px-1.5 font-display text-[11px] font-bold italic tracking-wider", champClass[driver.championship])}>
              {driver.championship}
            </span>
          )}
          {driver.carNumber != null && <span className="font-mono text-sm font-semibold text-ink-2 tabular">#{driver.carNumber}</span>}
          {driver.provenance.isFixture && (
            <span className="border border-fixture/50 bg-fixture/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-fixture">Dev fixture</span>
          )}
        </div>
        <p className="mt-1 truncate font-display text-xl leading-tight font-bold uppercase italic text-ink-1 md:text-2xl">
          <span className="font-semibold text-ink-2">{driver.firstName} </span>
          {driver.lastName}
        </p>
        {driver.team && <p className="truncate text-xs text-ink-2">{driver.team.name}</p>}
        {stats && (stats.position != null || stats.points != null) && (
          <dl className="mt-2 flex gap-4 font-mono text-[11px] tabular">
            {stats.position != null && (
              <div>
                <dt className="text-[9px] uppercase tracking-wider text-ink-3">P {stats.season}</dt>
                <dd className="text-ink-1">P{stats.position}</dd>
              </div>
            )}
            {stats.points != null && (
              <div>
                <dt className="text-[9px] uppercase tracking-wider text-ink-3">Pts</dt>
                <dd className="text-ink-1">{stats.points}</dd>
              </div>
            )}
            {stats.wins != null && (
              <div>
                <dt className="text-[9px] uppercase tracking-wider text-ink-3">Wins</dt>
                <dd className="text-ink-1">{stats.wins}</dd>
              </div>
            )}
          </dl>
        )}
      </div>
    </div>
  );
}

export function TeamOverlay({ team, championship, seasonYear, className }: { team: TeamSummary; championship: string; seasonYear?: number | null; className?: string }) {
  return (
    <div className={cn("pointer-events-none flex items-stretch gap-3", className)}>
      <span className="w-1 shrink-0" style={{ backgroundColor: team.primaryColor }} aria-hidden />
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-3">
          {championship}
          {seasonYear ? ` · ${seasonYear}` : ""}
        </p>
        <p className="font-display text-xl font-bold uppercase italic leading-tight text-ink-1 md:text-2xl">{team.name}</p>
      </div>
    </div>
  );
}
