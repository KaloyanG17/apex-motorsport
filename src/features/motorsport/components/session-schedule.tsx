import type { SessionSummary } from "@/contracts/motorsport";
import { Table, TableBody, TableHead, Td, Th, Tr } from "@/components/ui";
import { formatDateTime } from "../lib/format";

/** Weekend timetable in UTC and track-local time (IANA zone from the circuit map). */
export function SessionSchedule({ sessions, timeZone, nowIso }: { sessions: SessionSummary[]; timeZone: string | null; nowIso: string }) {
  const now = Date.parse(nowIso);
  return (
    <Table caption="Weekend schedule" captionHidden dense>
      <TableHead>
        <Tr>
          <Th>Session</Th>
          <Th>Day (UTC)</Th>
          <Th numeric>UTC</Th>
          {timeZone && <Th numeric>Local</Th>}
          <Th align="right">Status</Th>
        </Tr>
      </TableHead>
      <TableBody>
        {sessions.map((s) => {
          const utc = formatDateTime(s.startsAt);
          const local = timeZone ? formatDateTime(s.startsAt, timeZone) : null;
          const past = Date.parse(s.startsAt) < now;
          return (
            <Tr key={s.id}>
              <Td className="font-semibold">{s.name}</Td>
              <Td muted>{utc.day}</Td>
              <Td numeric>{utc.time}</Td>
              {local && (
                <Td numeric muted>
                  <span className="mr-1.5 hidden text-ink-3 md:inline">{local.day}</span>
                  {local.time}
                </Td>
              )}
              <Td align="right" className="type-meta">
                {s.status === "CANCELLED" ? "Cancelled" : s.status === "FINISHED" ? "Completed" : past ? "Past" : "Scheduled"}
              </Td>
            </Tr>
          );
        })}
      </TableBody>
    </Table>
  );
}
