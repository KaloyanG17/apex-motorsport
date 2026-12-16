import { connection } from "next/server";
import Link from "next/link";
import { LiveDot, StatBlock, StatGrid } from "@/components/ui";
import { formatLap } from "../lib/format";

type Snapshot = {
  position: number | null;
  bestLapMs: number | null;
  lastLapMs: number | null;
  gapToLeader: string | null;
  pitStops: number;
  sessionName: string;
  mode: "LIVE" | "HISTORICAL" | "UNAVAILABLE";
};

/** Latest/live session row for a driver from the Live feature (request-time; render inside <Suspense>). */
export async function DriverLiveSnapshot({ slug }: { slug: string }) {
  // live state depends on the current time: render at request time (parent is a Suspense boundary)
  await connection();
  let snap: Snapshot | null = null;
  try {
    const live = await import("@/features/live/server");
    snap = (await live.getDriverSessionSnapshot(slug)) as Snapshot | null;
  } catch {
    snap = null;
  }
  if (!snap || snap.mode === "UNAVAILABLE") return null;
  return (
    <section aria-labelledby="snapshot-h" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="snapshot-h" className="type-eyebrow flex items-center gap-2">
          <LiveDot tone={snap.mode === "LIVE" ? "live" : "idle"} />
          {snap.mode === "LIVE" ? "Live now" : "Last session (historical)"} · {snap.sessionName}
        </h2>
        <Link href="/live" className="type-meta hover:text-ink-1">
          Open timing →
        </Link>
      </div>
      <StatGrid>
        <StatBlock size="sm" label="Position" value={snap.position != null ? `P${snap.position}` : null} />
        <StatBlock size="sm" label="Best lap" value={snap.bestLapMs != null ? formatLap(snap.bestLapMs) : null} />
        <StatBlock size="sm" label="Gap to leader" value={snap.gapToLeader} />
        <StatBlock size="sm" label="Pit stops" value={snap.pitStops} />
      </StatGrid>
      <p className="type-meta">Source: OpenF1 · {snap.mode === "LIVE" ? "live timing" : "historical data, not live"}</p>
    </section>
  );
}
