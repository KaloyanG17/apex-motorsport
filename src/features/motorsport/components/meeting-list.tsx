import Link from "next/link";
import type { MeetingSummary } from "@/contracts/motorsport";
import { ChampionshipBadge, FixtureBadge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { weekendPhase } from "../lib/calendar";
import { formatDateRange } from "../lib/format";

/** Calendar rows: round, dates, event, circuit, country, phase. */
export function MeetingList({ meetings, nowIso, showChampionship = false }: { meetings: MeetingSummary[]; nowIso: string; showChampionship?: boolean }) {
  const now = new Date(nowIso);
  const nextId = meetings.find((m) => weekendPhase(m, now) !== "COMPLETED")?.id;
  return (
    <ol className="divide-y divide-line border-y border-line">
      {meetings.map((m) => {
        const phase = weekendPhase(m, now);
        const isNext = m.id === nextId;
        return (
          <li key={m.id} className={cn("group relative grid grid-cols-[3.5rem_1fr_auto] items-center gap-4 px-2 py-4 transition-colors hover:bg-surface-1 md:grid-cols-[4rem_10rem_1fr_12rem_7rem]", isNext && "bg-surface-1 shadow-[inset_3px_0_0_0_var(--color-accent)]")}>
            <span className={cn("type-number text-3xl", phase === "COMPLETED" ? "text-ink-3" : "text-ink-1")}>
              {String(m.round).padStart(2, "0")}
            </span>
            <span className="type-data hidden text-ink-2 md:block">{formatDateRange(m.startDate, m.endDate)}</span>
            <div className="min-w-0">
              <p className="flex items-center gap-2">
                {showChampionship && <ChampionshipBadge code={m.championship} />}
                <Link href={`/races/${m.slug}`} className="truncate font-display text-lg font-bold uppercase leading-tight after:absolute after:inset-0 focus-visible:outline-none">
                  {m.name}
                </Link>
                {m.provenance.isFixture && <FixtureBadge className="relative z-10" />}
              </p>
              <p className="type-meta mt-0.5 truncate">
                <span className="md:hidden">{formatDateRange(m.startDate, m.endDate)} · </span>
                {m.circuit.name}
                {m.circuit.locality ? ` · ${m.circuit.locality}` : ""}
              </p>
            </div>
            <span className="type-meta hidden truncate md:block">{m.country ?? m.circuit.country ?? "—"}</span>
            <span className={cn("justify-self-end font-mono text-[10.5px] uppercase tracking-[0.14em]", phase === "ONGOING" ? "text-accent" : isNext ? "text-ink-1" : "text-ink-3")}>
              {phase === "ONGOING" ? "This weekend" : phase === "UPCOMING" ? (isNext ? "Next" : "Upcoming") : "Completed"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
