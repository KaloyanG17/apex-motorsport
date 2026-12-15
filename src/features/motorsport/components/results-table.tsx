import Link from "next/link";
import type { ResultRow } from "@/contracts/motorsport";
import { Table, TableBody, TableHead, TeamBarCell, Td, Th, Tr } from "@/components/ui";
import { formatLap, formatPoints, resultTimeCell, statusLabel } from "../lib/format";

type Mode = "race" | "qualifying" | "grid" | "driver-recent";

const name = (r: ResultRow) => `${r.driver.firstName} ${r.driver.lastName}`;

/** Classification / qualifying / starting grid / a driver's recent results. Real rows only. */
export function ResultsTable({ rows, mode, caption, highlightSlug }: { rows: ResultRow[]; mode: Mode; caption: string; highlightSlug?: string }) {
  if (mode === "grid") {
    const grid = rows
      .filter((r) => r.gridPosition != null)
      .sort((a, b) => (a.gridPosition === 0 ? 99 : a.gridPosition!) - (b.gridPosition === 0 ? 99 : b.gridPosition!));
    return (
      <Table caption={caption} captionHidden dense>
        <TableHead>
          <Tr>
            <Th bar />
            <Th>Grid</Th>
            <Th>Driver</Th>
            <Th>Team</Th>
          </Tr>
        </TableHead>
        <TableBody>
          {grid.map((r) => (
            <Tr key={r.driver.id} interactive>
              <TeamBarCell color={r.team?.primaryColor} />
              <Td position>{r.gridPosition === 0 ? "PL" : r.gridPosition}</Td>
              <Td>
                <Link href={`/drivers/${r.driver.slug}`} className="hover:underline">
                  {name(r)}
                </Link>
              </Td>
              <Td muted>{r.team?.name ?? "—"}</Td>
            </Tr>
          ))}
        </TableBody>
      </Table>
    );
  }

  if (mode === "driver-recent") {
    return (
      <Table caption={caption} captionHidden dense>
        <TableHead>
          <Tr>
            <Th bar />
            <Th>Event</Th>
            <Th>Session</Th>
            <Th numeric>Grid</Th>
            <Th numeric>Result</Th>
            <Th numeric>Pts</Th>
          </Tr>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => (
            <Tr key={`${r.meeting?.slug}-${r.sessionType}-${i}`} interactive>
              <TeamBarCell color={r.team?.primaryColor} />
              <Td>
                {r.meeting ? (
                  <Link href={`/races/${r.meeting.slug}`} className="hover:underline">
                    <span className="type-meta mr-2">
                      {r.meeting.season} R{r.meeting.round}
                    </span>
                    {r.meeting.name}
                  </Link>
                ) : (
                  "—"
                )}
              </Td>
              <Td muted>{r.sessionType === "SPRINT" ? "Sprint" : "Race"}</Td>
              <Td numeric muted>
                {r.gridPosition === 0 ? "PL" : (r.gridPosition ?? "—")}
              </Td>
              <Td numeric>{r.status === "CLASSIFIED" ? `P${r.position}` : statusLabel(r)}</Td>
              <Td numeric>{formatPoints(r.points)}</Td>
            </Tr>
          ))}
        </TableBody>
      </Table>
    );
  }

  const winnerLaps = rows.find((r) => r.position === 1)?.laps ?? null;
  return (
    <Table caption={caption} captionHidden dense>
      <TableHead>
        <Tr>
          <Th bar />
          <Th>Pos</Th>
          <Th>Driver</Th>
          <Th className="hidden md:table-cell">Team</Th>
          {mode === "race" ? (
            <>
              <Th numeric className="hidden sm:table-cell">
                Laps
              </Th>
              <Th numeric>Time / Gap</Th>
              <Th numeric className="hidden lg:table-cell">
                Best lap
              </Th>
              <Th numeric>Pts</Th>
            </>
          ) : (
            <Th numeric>Best time</Th>
          )}
        </Tr>
      </TableHead>
      <TableBody>
        {rows.map((r) => (
          <Tr key={r.driver.id} interactive highlight={r.driver.slug === highlightSlug}>
            <TeamBarCell color={r.team?.primaryColor} label={r.team?.name} />
            <Td position>{r.status === "CLASSIFIED" || mode === "qualifying" ? r.position : statusLabel(r)}</Td>
            <Td>
              <Link href={`/drivers/${r.driver.slug}`} className="hover:underline">
                <span className="hidden sm:inline">{r.driver.firstName} </span>
                <span className="font-semibold uppercase">{r.driver.lastName}</span>
              </Link>
            </Td>
            <Td muted className="hidden md:table-cell">
              {r.team ? (
                <Link href={`/teams/${r.team.slug}`} className="hover:underline">
                  {r.team.name}
                </Link>
              ) : (
                "—"
              )}
            </Td>
            {mode === "race" ? (
              <>
                <Td numeric muted className="hidden sm:table-cell">
                  {r.laps ?? "—"}
                </Td>
                <Td numeric>{resultTimeCell(r, winnerLaps)}</Td>
                <Td numeric muted className="hidden lg:table-cell">
                  {formatLap(r.bestLapMs)}
                </Td>
                <Td numeric>{formatPoints(r.points)}</Td>
              </>
            ) : (
              <Td numeric>{formatLap(r.bestLapMs)}</Td>
            )}
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}
