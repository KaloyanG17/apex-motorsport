import Link from "next/link";
import type { StandingsTable as Standings } from "@/contracts/motorsport";
import { ProvenanceNote, Table, TableBody, TableHead, TeamBarCell, Td, Th, Tr } from "@/components/ui";
import { formatPoints } from "../lib/format";

export function StandingsTable({ table, limit, highlightSlug }: { table: Standings; limit?: number; highlightSlug?: string }) {
  const rows = limit ? table.rows.slice(0, limit) : table.rows;
  const leader = table.rows[0]?.points ?? 0;
  const isDriver = table.kind === "DRIVER";
  return (
    <div className="flex flex-col gap-2">
      <Table caption={`${table.championship} ${table.season} ${isDriver ? "drivers'" : "constructors'"} standings after round ${table.afterRound}`} captionHidden dense>
        <TableHead>
          <Tr>
            <Th bar />
            <Th>Pos</Th>
            <Th>{isDriver ? "Driver" : "Team"}</Th>
            {isDriver && <Th className="hidden sm:table-cell">Team</Th>}
            <Th numeric className="hidden sm:table-cell">
              Wins
            </Th>
            <Th numeric className="hidden md:table-cell">
              Gap
            </Th>
            <Th numeric>Pts</Th>
          </Tr>
        </TableHead>
        <TableBody>
          {rows.map((r) => {
            const slug = isDriver ? r.driver?.slug : r.team?.slug;
            return (
              <Tr key={`${slug}-${r.position}`} interactive highlight={!!highlightSlug && slug === highlightSlug}>
                <TeamBarCell color={r.team?.primaryColor} label={r.team?.name} />
                <Td position>{r.position || "—"}</Td>
                <Td>
                  {isDriver && r.driver ? (
                    <Link href={`/drivers/${r.driver.slug}`} className="hover:underline">
                      <span className="hidden sm:inline">{r.driver.firstName} </span>
                      <span className="font-semibold uppercase">{r.driver.lastName}</span>
                    </Link>
                  ) : r.team ? (
                    <Link href={`/teams/${r.team.slug}`} className="font-semibold hover:underline">
                      {r.team.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </Td>
                {isDriver && (
                  <Td muted className="hidden sm:table-cell">
                    {r.team ? (
                      <Link href={`/teams/${r.team.slug}`} className="hover:underline">
                        {r.team.name}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </Td>
                )}
                <Td numeric muted className="hidden sm:table-cell">
                  {r.wins}
                </Td>
                <Td numeric muted className="hidden md:table-cell">
                  {r.position === 1 ? "—" : `−${formatPoints(leader - r.points)}`}
                </Td>
                <Td numeric className="font-semibold">
                  {formatPoints(r.points)}
                </Td>
              </Tr>
            );
          })}
        </TableBody>
      </Table>
      <ProvenanceNote provenance={table.provenance} />
    </div>
  );
}
