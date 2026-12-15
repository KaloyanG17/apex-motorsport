import type { ChampionshipCode } from "@/contracts/common";
import { UnavailableState } from "@/components/ui";

/** Shown wherever F2/F3 results, standings or statistics would appear. Never fixtured. */
export function NoResultsFeed({ championship, what }: { championship: ChampionshipCode; what: string }) {
  return (
    <UnavailableState
      what={`${championship} ${what}`}
      reason={`No licensed ${championship} results feed configured. FIA Formula 2/3 publish no public data API, so results, standings and statistics are not shown rather than estimated.`}
    />
  );
}
