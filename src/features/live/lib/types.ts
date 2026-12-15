/**
 * Live feature public types. Pure (no server imports) — safe for client + server + Three.js agent.
 */
import type { LiveSessionState, LiveTimingRow } from "@/contracts/live";

/**
 * Circuit centreline consumed by the Three.js agent (`<CircuitScene>`, `<TelemetryReplay>`).
 *
 * - `points`: closed loop, evenly spaced by arc length, starting at the timing line (fraction 0).
 *   Coordinates are `[x, y, z]` in a UNIT frame: x/y is the ground plane (OpenF1 native axes, centred,
 *   scaled so the longest horizontal extent spans [-1, 1]); z is elevation, centred on 0 and scaled by
 *   the SAME factor (so it is true-to-scale, i.e. small). Three.js consumers typically map
 *   `[x, y, z] → new Vector3(x, z, -y)`.
 * - `sectors`/`corners`/`drsZones` use fractions of lap distance in [0, 1).
 * - `corners` are curvature-derived approximations; numbering may differ from the official turn numbers.
 * - `transform` maps raw OpenF1 `location` x/y/z into this frame exactly: unit = (raw - c) * scale.
 * - `drsZones` is empty when not derivable (always empty for 2026+, where DRS no longer exists).
 */
export type CircuitLayout = {
  circuitSlug: string;
  name: string;
  points: [number, number, number][];
  sectors: { index: 1 | 2 | 3; startFraction: number; endFraction: number }[];
  corners: { number: number; fraction: number; label?: string }[];
  drsZones: { startFraction: number; endFraction: number }[];
  source: string;
  authenticity: "OFFICIAL" | "REPRESENTATIVE";
  /** Normalisation applied to raw OpenF1 location coords: unit = (raw - c) * scale (same scale for x, y, z). */
  transform?: { cx: number; cy: number; cz: number; scale: number };
};

export type LiveMode = LiveSessionState["mode"];

/** Extra, non-contract detail the /live UI uses (purple/green sectors, header). Superset of the contract. */
export interface LiveSessionInsights {
  sessionType: string;
  isRaceLike: boolean;
  year: number;
  meetingKey: number;
  circuitKey: number;
  circuitShortName: string;
  countryName: string;
  dateStart: string;
  dateEnd: string;
  /** newest provider data point seen for this session (ISO) */
  newestDataAt: string | null;
  /** when this server fetched it (ISO) */
  fetchedAt: string;
  overallBestLapMs: number | null;
  overallBestSectorsMs: [number | null, number | null, number | null];
  /** keyed by driver number */
  personalBestSectorsMs: Record<number, [number | null, number | null, number | null]>;
  /** latest track-wide flag / safety car state, derived from race control (e.g. "GREEN", "RED", "SAFETY CAR") */
  trackStatus: string | null;
  drivers: Record<number, { fullName: string | null; teamName: string | null; headshotUrl: string | null }>;
}

export type LiveSessionView = LiveSessionState & { insights: LiveSessionInsights | null };

export interface SessionSummary {
  sessionKey: string;
  sessionName: string;
  sessionType: string;
  meetingKey: number;
  meetingName: string | null;
  circuitKey: number;
  circuitShortName: string;
  location: string;
  countryName: string;
  dateStart: string;
  dateEnd: string;
  year: number;
}

export interface SessionDriver {
  driverNumber: number;
  code: string | null;
  fullName: string | null;
  teamName: string | null;
  teamColor: string | null;
  headshotUrl: string | null;
  driverSlug: string | null;
}

/** GET /api/live/status payload (nav live indicator). */
export interface LiveStatus {
  mode: LiveMode;
  sessionKey: string | null;
  sessionName: string | null;
  meetingName: string | null;
  startsAt: string | null;
  /** newest provider data point (ISO) — LIVE is only valid until dataAsOf + 60 s */
  dataAsOf: string | null;
}

export type DriverSessionSnapshot = LiveTimingRow & { sessionName: string; mode: LiveMode };
