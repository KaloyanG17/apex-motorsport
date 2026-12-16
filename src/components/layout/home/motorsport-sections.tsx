import "server-only";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { ChampionshipCode } from "@/contracts/common";
import type { MeetingSummary, SessionSummary, StandingsTable } from "@/contracts/motorsport";
import { getCurrentSeason, getCurrentWeekend, getStandings, getUpcomingMeetings } from "@/features/motorsport/server";
import { CountdownTimer } from "@/components/ui/countdown-timer";
import { ChampionshipBadge, EmptyState, ErrorState, FixtureBadge, ProvenanceNote } from "@/components/ui/primitives";
import { logger } from "@/server/logger";
import { cn } from "@/lib/utils";
import { formatDateRange, formatSessionUtc, SESSION_SHORT } from "../format";
import { LocalTime } from "../local-time";
import { championshipHref, driverHref, meetingHref, teamHref } from "../routes";
import { requestNow } from "./request-time";
import { CompactEmpty, CompactError, CompactUnavailable } from "./compact-states";

const CHAMP_VAR: Record<ChampionshipCode, string> = { F1: "var(--color-f1)", F2: "var(--color-f2)", F3: "var(--color-f3)" };
const CHAMP_NAME: Record<ChampionshipCode, string> = { F1: "Formula 1", F2: "Formula 2", F3: "Formula 3" };

/* ───────────────────────── Weekend panel ───────────────────────── */

function nextSession(sessions: SessionSummary[], now: number): SessionSummary | null {
  return (
    sessions
      .filter((s) => s.status !== "CANCELLED" && s.status !== "FINISHED" && new Date(s.startsAt).getTime() > now)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null
  );
}

function WeekendCard({ code, meeting, now }: { code: ChampionshipCode; meeting: MeetingSummary | null; now: number }) {
  const style = { "--team": CHAMP_VAR[code] } as CSSProperties;
  if (!meeting) {
    return (
      <div className="theme-day sticker team-bar-top flex flex-col gap-3 p-5" style={style}>
        <div className="flex items-center gap-2">
          <ChampionshipBadge code={code} />
          <span className="text-[11px] font-extrabold tracking-[0.14em] text-ink-3 uppercase">{CHAMP_NAME[code]}</span>
        </div>
        <CompactUnavailable
          what="No weekend on record"
          reason={
            code === "F1"
              ? "No current or upcoming F1 weekend in our calendar data — it may be the off-season or the calendar hasn't synced."
              : `No licensed ${code} calendar feed is connected yet, so we can't show its schedule.`
          }
        />
      </div>
    );
  }

  const sessions = [...meeting.sessions].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = nextSession(sessions, now);
  const liveNow = sessions.find((s) => s.status === "LIVE");
  const startsAt = new Date(meeting.startDate).getTime();
  // endDate is a calendar day: treat the weekend as over at the end of that (UTC) day.
  const endsAt = new Date(meeting.endDate ?? meeting.startDate).getTime() + 86400_000;
  const when = endsAt < now ? "Last race" : startsAt <= now + 2 * 86400_000 ? "This weekend" : "Next up";

  return (
    <article className="theme-day sticker sticker-hover team-bar-top group relative flex flex-col p-5 pt-6" style={style} aria-labelledby={`wk-${meeting.id}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ChampionshipBadge code={code} />
          <span className="text-[11px] font-extrabold tracking-[0.14em] text-ink-3 uppercase">
            {when} · Rd {meeting.round}
          </span>
        </div>
        {meeting.provenance.isFixture && <FixtureBadge />}
      </div>

      <h3 id={`wk-${meeting.id}`} className="mt-3 type-h3 text-2xl text-ink-1 uppercase">
        <Link href={meetingHref(meeting.slug)} className="hover:text-accent">
          {meeting.name}
        </Link>
      </h3>
      <p className="type-meta mt-1">
        {[meeting.circuit.name, meeting.circuit.locality, meeting.country ?? meeting.circuit.country].filter(Boolean).join(" · ")}
      </p>
      <p className="type-data mt-1 text-ink-2">{formatDateRange(meeting.startDate, meeting.endDate)}</p>

      {liveNow ? (
        <p className="mt-4 inline-flex items-center gap-2 self-start rounded-full border-2 border-line-strong bg-live px-3 py-1 text-[11px] font-extrabold tracking-[0.14em] text-white uppercase">
          <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-white" /> {liveNow.name} live
        </p>
      ) : next ? (
        <div className="mt-4 rounded-[14px] border-2 border-line-strong bg-sun-soft px-3 py-2">
          <p className="type-eyebrow">{next.name}</p>
          <CountdownTimer target={next.startsAt} variant="inline" className="mt-1 text-lg" completeLabel="Starting now" />
        </div>
      ) : null}

      {sessions.length > 0 ? (
        <table className="mt-4 w-full text-sm">
          <caption className="sr-only">{meeting.name} session schedule (your local time)</caption>
          <tbody className="divide-y-2 divide-dashed divide-line">
            {sessions.map((s) => {
              const isNext = next?.id === s.id;
              const done = s.status === "FINISHED";
              return (
                <tr key={s.id} className={cn(done && "text-ink-3", isNext && "text-ink-1")}>
                  <th scope="row" className="w-16 py-1.5 text-left font-display uppercase">
                    {SESSION_SHORT[s.type] ?? s.name}
                  </th>
                  <td className="type-data py-1.5 text-ink-2">
                    <LocalTime iso={s.startsAt} utcText={formatSessionUtc(s.startsAt)} />
                  </td>
                  <td className="py-1.5 text-right text-[10px] font-extrabold tracking-[0.12em] uppercase">
                    {s.status === "LIVE" ? (
                      <span className="text-live">Live</span>
                    ) : s.status === "CANCELLED" ? (
                      <span className="text-warn">Cancelled</span>
                    ) : s.status === "DELAYED" ? (
                      <span className="text-warn">Delayed</span>
                    ) : done ? (
                      <span>Done</span>
                    ) : isNext ? (
                      <span className="text-accent">Next</span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="mt-4 text-xs text-ink-3">Session times not published yet.</p>
      )}

      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <ProvenanceNote provenance={meeting.provenance} className="min-w-0" />
        <Link href={meetingHref(meeting.slug)} className="relative z-10 shrink-0 rounded-full border-2 border-line-strong px-3 py-1 text-[12px] font-extrabold text-ink-1 hover:bg-sun">
          Race hub →
        </Link>
      </div>
    </article>
  );
}

export async function WeekendSection({ scope: scopeP }: { scope: Promise<ChampionshipCode[]> }) {
  const now = await requestNow();
  const scope = await scopeP;
  let weekend: Partial<Record<ChampionshipCode, MeetingSummary | null>>;
  try {
    weekend = await getCurrentWeekend();
  } catch (e) {
    logger.error("home.weekend failed", { err: String(e) });
    return <ErrorState title="Race weekends are unavailable" description="The calendar service didn't respond. Try again shortly." />;
  }
  return (
    <div
      className={cn(
        "tilt-grid grid gap-6 md:gap-7",
        scope.length === 3 ? "md:grid-cols-3" : scope.length === 2 ? "md:grid-cols-2" : "grid-cols-1",
      )}
    >
      {scope.map((code) => (
        <WeekendCard key={code} code={code} meeting={weekend[code] ?? null} now={now} />
      ))}
    </div>
  );
}

/* ───────────────────────── Calendar strip ───────────────────────── */

export async function CalendarStripSection({ scope: scopeP }: { scope: Promise<ChampionshipCode[]> }) {
  await requestNow(); // request-time: reads the clock (current season / upcoming)
  const scope = await scopeP;
  let meetings: MeetingSummary[];
  try {
    meetings = await getUpcomingMeetings({ limit: 12, championship: scope.length === 1 ? scope[0] : undefined });
  } catch (e) {
    logger.error("home.calendar failed", { err: String(e) });
    return <ErrorState title="Calendar unavailable" description="Upcoming races couldn't be loaded." />;
  }
  const list = meetings.filter((m) => scope.includes(m.championship)).sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (!list.length) {
    return <EmptyState title="No upcoming races" description="No future weekends are on the calendar for the selected championships." />;
  }
  return (
    <ol className="tilt-grid -mx-[var(--page-gutter)] flex snap-x snap-mandatory gap-5 overflow-x-auto px-[var(--page-gutter)] pt-3 pb-6 [scrollbar-width:thin]">
      {list.map((m) => (
        <li
          key={m.id}
          className="theme-day sticker sticker-hover team-bar-top group relative flex w-60 shrink-0 snap-start flex-col p-4 pt-5"
          style={{ "--team": CHAMP_VAR[m.championship] } as CSSProperties}
        >
          <div className="flex items-center justify-between">
            <ChampionshipBadge code={m.championship} />
            <span className="type-data text-ink-3">R{String(m.round).padStart(2, "0")}</span>
          </div>
          <p className="type-number mt-3 text-[1.7rem] text-accent">{formatDateRange(m.startDate, m.endDate)}</p>
          <h3 className="mt-1 font-display text-base leading-tight text-ink-1">
            <Link href={meetingHref(m.slug)} className="after:absolute after:inset-0 group-hover:text-accent">
              {m.name}
            </Link>
          </h3>
          <p className="type-meta mt-auto truncate pt-2">{m.country ?? m.circuit.country ?? m.circuit.name}</p>
          {m.provenance.isFixture && <FixtureBadge className="mt-2 self-start" />}
        </li>
      ))}
    </ol>
  );
}

/* ───────────────────────── Compact standings ───────────────────────── */

async function loadStandings(code: ChampionshipCode): Promise<{ code: ChampionshipCode; table: StandingsTable | null; error: boolean }> {
  try {
    const season = await getCurrentSeason(code);
    const table = await getStandings(code, season, "DRIVER");
    return { code, table, error: false };
  } catch (e) {
    logger.error("home.standings failed", { code, err: String(e) });
    return { code, table: null, error: true };
  }
}

function StandingsBlock({ code, table, error }: { code: ChampionshipCode; table: StandingsTable | null; error: boolean }) {
  const head = (
    <div className="mb-2 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <ChampionshipBadge code={code} />
        <span className="text-[11px] font-extrabold tracking-[0.14em] text-ink-3 uppercase">
          Drivers{table ? ` · ${table.season} · after Rd ${table.afterRound}` : ""}
        </span>
      </div>
      {table && (
        <Link href={championshipHref(code)} className="text-[12px] font-bold text-ink-2 underline decoration-2 decoration-accent underline-offset-4 hover:text-ink-1">
          Full →
        </Link>
      )}
    </div>
  );
  if (error) return <div>{head}<CompactError what={`${code} standings`} /></div>;
  if (!table || table.rows.length === 0) {
    return (
      <div>
        {head}
        <CompactUnavailable
          what={`${code} standings`}
          reason={
            code === "F1"
              ? "Standings haven't been synced from the results provider yet."
              : `No licensed ${code} results feed is connected. We never estimate or fabricate standings.`
          }
        />
      </div>
    );
  }
  const rows = table.rows.slice(0, 10);
  return (
    <div>
      {head}
      <div className="sticker overflow-hidden px-3 py-1">
      <table className="w-full text-sm">
        <caption className="sr-only">
          {code} drivers&apos; championship, {table.season}, top {rows.length}
        </caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Position</th>
            <th scope="col">Driver</th>
            <th scope="col">Points</th>
          </tr>
        </thead>
        <tbody className="divide-y-2 divide-dashed divide-line">
          {rows.map((r) => {
            const name = r.driver ? `${r.driver.firstName} ${r.driver.lastName}` : (r.team?.name ?? "—");
            return (
              <tr key={`${r.position}-${r.driver?.slug ?? r.team?.slug}`} className="group">
                <td className="type-data w-7 py-1.5 text-ink-3">{r.position}</td>
                <td className="py-1.5">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="size-3 shrink-0 rounded-full border-[1.5px] border-line-strong" style={{ backgroundColor: r.team?.primaryColor ?? "var(--color-surface-3)" }} />
                    {r.driver ? (
                      <Link href={driverHref(r.driver.slug)} className="truncate text-ink-1 hover:text-accent">
                        <span className="hidden sm:inline">{r.driver.firstName} </span>
                        <span className="font-semibold uppercase">{r.driver.lastName}</span>
                      </Link>
                    ) : r.team ? (
                      <Link href={teamHref(r.team.slug)} className="truncate text-ink-1 hover:text-accent">
                        {name}
                      </Link>
                    ) : (
                      <span className="truncate">{name}</span>
                    )}
                  </span>
                </td>
                <td className="type-data py-1.5 text-right text-ink-1">{r.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      <ProvenanceNote provenance={table.provenance} className="mt-2" />
    </div>
  );
}

export async function StandingsSection({ scope: scopeP }: { scope: Promise<ChampionshipCode[]> }) {
  await requestNow(); // request-time: reads the clock (current season / upcoming)
  const scope = await scopeP;
  const blocks = await Promise.all(scope.map(loadStandings));
  if (!blocks.length) return <CompactEmpty title="No championship selected" />;
  return (
    <div className="space-y-6">
      {blocks.map((b) => (
        <StandingsBlock key={b.code} {...b} />
      ))}
    </div>
  );
}
