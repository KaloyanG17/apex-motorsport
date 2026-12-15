/**
 * SHARED CONTRACT — live timing & telemetry. Produced by src/features/live, consumed by live pages
 * and the 3D telemetry visualiser.
 */
import type { Provenance } from "./common";

export interface LiveTimingRow {
  position: number | null;
  driverNumber: number;
  driverSlug: string | null; // resolved via ExternalRef; null if unknown
  code: string | null;
  teamColor: string | null;
  lastLapMs: number | null;
  bestLapMs: number | null;
  sectorsMs: [number | null, number | null, number | null];
  gapToLeader: string | null; // provider strings like "+1.234" or "1 LAP"
  interval: string | null;
  tyre: { compound: string | null; ageLaps: number | null } | null;
  pitStops: number;
  speedTrapKph: number | null;
}

export interface RaceControlMessage {
  at: string;
  category: string;
  flag: string | null;
  message: string;
  lap: number | null;
}

export interface WeatherSnapshot {
  at: string;
  airTempC: number | null;
  trackTempC: number | null;
  humidity: number | null;
  rainfall: boolean | null;
  windSpeedMs: number | null;
}

export interface LiveSessionState {
  sessionKey: string; // provider session key
  meetingName: string;
  sessionName: string;
  /** "LIVE" only when the provider confirms the session is in progress AND data is fresh (<60s). */
  mode: "LIVE" | "HISTORICAL" | "UNAVAILABLE";
  status: string | null;
  lap: number | null;
  totalLaps: number | null;
  timing: LiveTimingRow[];
  raceControl: RaceControlMessage[];
  weather: WeatherSnapshot | null;
  provenance: Provenance;
}

/** One telemetry sample, normalised. Coordinates are provider-native track units. */
export interface TelemetrySample {
  t: number; // ms since lap start
  x: number;
  y: number;
  z: number;
  speedKph: number | null;
  throttle: number | null; // 0..100
  brake: number | null; // 0..100 (or 0/100 if provider is boolean)
  gear: number | null;
  rpm: number | null;
}

export interface TelemetryLap {
  sessionKey: string;
  driverNumber: number;
  lap: number;
  samples: TelemetrySample[];
  provenance: Provenance;
}

/** Server-Sent Events payloads on GET /api/live/stream?session=... */
export type LiveStreamEvent =
  | { type: "state"; data: LiveSessionState }
  | { type: "heartbeat"; at: string }
  | { type: "error"; message: string };
