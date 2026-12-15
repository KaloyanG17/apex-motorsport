/**
 * Zod schemas for the OpenF1 v1 endpoints we consume (verified against live responses, Dec 2026).
 * Pure module (no server-only) so unit tests can validate recorded fixtures.
 * Unknown keys are stripped; nullable fields are those observed null in real payloads.
 */
import { z } from "zod";

const num = z.number();
const nnum = z.number().nullable().optional().transform((v) => v ?? null);
const nstr = z.string().nullable().optional().transform((v) => v ?? null);

export const SessionSchema = z.object({
  session_key: num,
  session_type: z.string(),
  session_name: z.string(),
  date_start: z.string(),
  date_end: z.string(),
  meeting_key: num,
  circuit_key: num,
  circuit_short_name: z.string(),
  country_name: z.string(),
  location: z.string(),
  year: num,
  is_cancelled: z.boolean().optional().default(false),
});
export type OF1Session = z.infer<typeof SessionSchema>;

export const MeetingSchema = z.object({
  meeting_key: num,
  meeting_name: z.string(),
  meeting_official_name: nstr,
  location: z.string(),
  country_name: z.string(),
  circuit_key: num,
  circuit_short_name: z.string(),
  date_start: z.string(),
  date_end: nstr,
  year: num,
});
export type OF1Meeting = z.infer<typeof MeetingSchema>;

export const DriverSchema = z.object({
  session_key: num,
  driver_number: num,
  broadcast_name: nstr,
  full_name: nstr,
  name_acronym: nstr,
  team_name: nstr,
  team_colour: nstr,
  first_name: nstr,
  last_name: nstr,
  headshot_url: nstr,
});
export type OF1Driver = z.infer<typeof DriverSchema>;

export const PositionSchema = z.object({
  date: z.string(),
  driver_number: num,
  position: num,
});
export type OF1Position = z.infer<typeof PositionSchema>;

/** gap_to_leader / interval: seconds (number), "+1 LAP"/"+2 LAPS" (string) or null. */
const gap = z.union([z.number(), z.string()]).nullable().optional().transform((v) => v ?? null);
export const IntervalSchema = z.object({
  date: z.string(),
  driver_number: num,
  gap_to_leader: gap,
  interval: gap,
});
export type OF1Interval = z.infer<typeof IntervalSchema>;

export const LapSchema = z.object({
  driver_number: num,
  lap_number: num,
  date_start: nstr,
  duration_sector_1: nnum,
  duration_sector_2: nnum,
  duration_sector_3: nnum,
  i1_speed: nnum,
  i2_speed: nnum,
  st_speed: nnum,
  is_pit_out_lap: z.boolean().nullable().optional().transform((v) => v ?? false),
  lap_duration: nnum,
});
export type OF1Lap = z.infer<typeof LapSchema>;

export const StintSchema = z.object({
  driver_number: num,
  stint_number: num,
  lap_start: nnum,
  lap_end: nnum,
  compound: nstr,
  tyre_age_at_start: nnum,
});
export type OF1Stint = z.infer<typeof StintSchema>;

export const PitSchema = z.object({
  date: z.string(),
  driver_number: num,
  lap_number: nnum,
  /** deprecated by OpenF1 end of 2026 — prefer lane_duration */
  pit_duration: nnum,
  lane_duration: nnum,
  stop_duration: nnum,
});
export type OF1Pit = z.infer<typeof PitSchema>;

export const RaceControlSchema = z.object({
  date: z.string(),
  driver_number: nnum,
  lap_number: nnum,
  category: z.string(),
  flag: nstr,
  scope: nstr,
  sector: nnum,
  message: z.string(),
});
export type OF1RaceControl = z.infer<typeof RaceControlSchema>;

export const WeatherSchema = z.object({
  date: z.string(),
  air_temperature: nnum,
  track_temperature: nnum,
  humidity: nnum,
  rainfall: z.union([z.number(), z.boolean()]).nullable().optional().transform((v) => (v == null ? null : Boolean(v))),
  wind_speed: nnum,
  wind_direction: nnum,
  pressure: nnum,
});
export type OF1Weather = z.infer<typeof WeatherSchema>;

export const SessionResultSchema = z.object({
  driver_number: num,
  position: nnum,
  number_of_laps: nnum,
  dnf: z.boolean().nullable().optional(),
  dns: z.boolean().nullable().optional(),
  dsq: z.boolean().nullable().optional(),
});
export type OF1SessionResult = z.infer<typeof SessionResultSchema>;

export const CarDataSchema = z.object({
  date: z.string(),
  driver_number: num,
  speed: nnum,
  throttle: nnum,
  brake: nnum,
  n_gear: nnum,
  rpm: nnum,
  /** 0/1 off, 8 eligible, 10/12/14 open. null from 2026 (DRS replaced by active aero). */
  drs: nnum,
});
export type OF1CarData = z.infer<typeof CarDataSchema>;

export const LocationSchema = z.object({
  date: z.string(),
  driver_number: num,
  x: num,
  y: num,
  z: num,
});
export type OF1Location = z.infer<typeof LocationSchema>;

/** Parse an array payload leniently: invalid rows are dropped instead of failing the whole response. */
export function parseRows<T>(schema: z.ZodType<T>, payload: unknown): T[] {
  if (!Array.isArray(payload)) return [];
  const out: T[] = [];
  for (const row of payload) {
    const r = schema.safeParse(row);
    if (r.success) out.push(r.data);
  }
  return out;
}
