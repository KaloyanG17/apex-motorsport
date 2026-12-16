import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { ChampionshipCode } from "@/contracts/common";
import { ChampionshipBadge, FixtureBadge } from "@/components/ui";
import { GridSkeleton, PageHeader } from "@/features/motorsport/components/page-header";
import { weekendPhase } from "@/features/motorsport/lib/calendar";
import { formatPoints } from "@/features/motorsport/lib/format";
import { parseScope } from "@/lib/url-state/championship-scope";
import { cGetCurrentSeason, cGetStandings, cListMeetings, cNow } from "@/features/motorsport/server/cached";

export const metadata: Metadata = {
  title: "Championships — F1, F2 & F3 standings",
  description: "Drivers' and teams' standings and season progress for Formula 1, Formula 2 and Formula 3.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

const NAMES: Record<ChampionshipCode, string> = {
  F1: "FIA Formula One World Championship",
  F2: "FIA Formula 2 Championship",
  F3: "FIA Formula 3 Championship",
};

export default function ChampionshipsPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="page-container pb-16">
      <PageHeader eyebrow="Standings" title="Championships" />
      <Suspense fallback={<GridSkeleton count={3} className="h-64" />}>
        <ChampionshipsIndex searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ChampionshipsIndex({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const scope = parseScope(sp.c);
  const nowIso = await cNow();
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {scope.map((code) => (
        <ChampionshipCard key={code} code={code} nowIso={nowIso} />
      ))}
    </div>
  );
}

async function ChampionshipCard({ code, nowIso }: { code: ChampionshipCode; nowIso: string }) {
  const season = await cGetCurrentSeason(code);
  const [meetings, drivers, teams] = await Promise.all([
    cListMeetings(code, season),
    cGetStandings(code, season, "DRIVER"),
    cGetStandings(code, season, "TEAM"),
  ]);
  const done = meetings.filter((m) => weekendPhase(m, new Date(nowIso)) === "COMPLETED").length;
  const fixture = meetings.some((m) => m.provenance.isFixture);
  return (
    <article className="sticker sticker-hover group relative flex flex-col gap-5 p-5">
      <div className="flex items-center justify-between gap-2">
        <ChampionshipBadge code={code} />
        {fixture && <FixtureBadge className="relative z-10" />}
      </div>
      <div>
        <p className="type-eyebrow">{season} season</p>
        <h2 className="type-h3 mt-1 text-ink-1">
          <Link href={`/championships/${code}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {NAMES[code]}
          </Link>
        </h2>
      </div>
      <div>
        <p className="type-meta">
          {meetings.length ? `${done} / ${meetings.length} rounds completed` : "No calendar synced"}
        </p>
        {meetings.length > 0 && (
          <div className="mt-1.5 h-3 overflow-hidden rounded-full border-2 border-line-strong bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-accent" style={{ width: `${(done / meetings.length) * 100}%` }} />
          </div>
        )}
      </div>
      {drivers && teams ? (
        <dl className="mt-auto grid grid-cols-2 gap-4 border-t-2 border-dashed border-line pt-4 text-sm">
          <div>
            <dt className="type-eyebrow">Drivers&apos; leader</dt>
            <dd className="mt-1 font-semibold text-ink-1">
              {drivers.rows[0]?.driver ? `${drivers.rows[0].driver.firstName} ${drivers.rows[0].driver.lastName}` : "—"}
            </dd>
            <dd className="type-data text-ink-2">{formatPoints(drivers.rows[0]?.points)} pts</dd>
          </div>
          <div>
            <dt className="type-eyebrow">Teams&apos; leader</dt>
            <dd className="mt-1 font-semibold text-ink-1">{teams.rows[0]?.team?.name ?? "—"}</dd>
            <dd className="type-data text-ink-2">{formatPoints(teams.rows[0]?.points)} pts</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-auto border-t-2 border-dashed border-line pt-4 text-sm text-ink-2">
          {code === "F1" ? "Standings not synced for this season." : `No licensed ${code} results feed configured — standings unavailable.`}
        </p>
      )}
    </article>
  );
}
