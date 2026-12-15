import Link from "next/link";
import type { CareerSeason } from "@/contracts/motorsport";
import { ChampionshipBadge, FixtureBadge, Table, TableBody, TableHead, TeamBarCell, Td, Th, Tr } from "@/components/ui";
import { formatPoints, ordinal } from "../lib/format";

/** One row per season-team entry (mid-season moves = two rows). Position/points are the driver's season totals. */
export function CareerTable({ career, fixtureTeams }: { career: CareerSeason[]; fixtureTeams?: Set<string> }) {
  return (
    <Table caption="Career history" captionHidden dense>
      <TableHead>
        <Tr>
          <Th bar />
          <Th>Season</Th>
          <Th>Series</Th>
          <Th>Team</Th>
          <Th numeric>No.</Th>
          <Th numeric>Pos</Th>
          <Th numeric>Pts</Th>
          <Th numeric>Wins</Th>
        </Tr>
      </TableHead>
      <TableBody>
        {career.map((c, i) => (
          <Tr key={`${c.year}-${c.team.slug}-${i}`} interactive>
            <TeamBarCell color={c.team.primaryColor} />
            <Td className="type-data">{c.year}</Td>
            <Td>
              <ChampionshipBadge code={c.championship} />
            </Td>
            <Td>
              <Link href={`/teams/${c.team.slug}`} className="hover:underline">
                {c.team.name}
              </Link>
              {fixtureTeams?.has(c.team.slug) && <FixtureBadge className="ml-2" />}
            </Td>
            <Td numeric muted>
              {c.carNumber ?? "—"}
            </Td>
            <Td numeric>{c.position ? ordinal(c.position) : "—"}</Td>
            <Td numeric>{formatPoints(c.points)}</Td>
            <Td numeric muted>
              {c.points == null ? "—" : c.wins}
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}
