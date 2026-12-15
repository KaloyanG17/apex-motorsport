import Link from "next/link";
import type { LiveTimingRow } from "@/contracts/live";
import { buttonVariants } from "@/components/ui/button";
import { formatLapTime, formatSector } from "../lib/format";
import type { LiveSessionView } from "../lib/types";
import { TyreBadge } from "./timing-tower";

export function DriverDrilldown({ row, state }: { row: LiveTimingRow; state: LiveSessionView }) {
  const info = state.insights?.drivers[row.driverNumber];
  const pb = state.insights?.personalBestSectorsMs[row.driverNumber] ?? [null, null, null];
  const ideal = pb.every((v) => v != null) ? pb.reduce<number>((a, b) => a + (b ?? 0), 0) : null;
  return (
    <div className="flex flex-col gap-4 border-l-4 px-4 py-4 md:flex-row md:items-center" style={{ borderColor: row.teamColor ?? undefined }}>
      {info?.headshotUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- remote F1 media host, not in next.config images
        <img src={info.headshotUrl} alt="" loading="lazy" referrerPolicy="no-referrer" width={64} height={64} className="h-16 w-16 bg-surface-3 object-cover" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-bold uppercase text-ink-1">{info?.fullName ?? row.code ?? `Car ${row.driverNumber}`}</p>
        <p className="font-mono text-xs text-ink-3">
          #{row.driverNumber} · {info?.teamName ?? "Team unknown"}
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-xs tabular sm:grid-cols-4">
          <div>
            <dt className="text-ink-3">Best lap</dt>
            <dd className="text-ink-1">{formatLapTime(row.bestLapMs)}</dd>
          </div>
          <div>
            <dt className="text-ink-3">Best sectors</dt>
            <dd className="text-ink-1">{pb.map((s) => formatSector(s)).join(" / ")}</dd>
          </div>
          <div>
            <dt className="text-ink-3">Ideal lap</dt>
            <dd className="text-ink-1">{formatLapTime(ideal)}</dd>
          </div>
          <div>
            <dt className="text-ink-3">Tyre</dt>
            <dd>
              <TyreBadge tyre={row.tyre} />
            </dd>
          </div>
        </dl>
      </div>
      <div className="flex flex-wrap gap-2">
        {row.driverSlug && (
          <Link href={`/drivers/${row.driverSlug}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            Driver profile
          </Link>
        )}
        {row.bestLapMs != null && (
          <Link
            href={`/experience/telemetry?session=${state.sessionKey}&driver=${row.driverNumber}`}
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            Fastest-lap telemetry
          </Link>
        )}
      </div>
    </div>
  );
}
