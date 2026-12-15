import "server-only";
import { z } from "zod";
import type { ChampionshipCode } from "@/contracts/common";
import { ProviderError, type MotorsportDataProvider, type RawDriver } from "@/contracts/providers";
import { cached } from "@/server/cache";
import { env } from "@/server/env";
import { fetchJson } from "@/server/http";
import { normaliseHex } from "../lib/team-colors";

/**
 * OpenF1 used as a REFERENCE enrichment source only (not live): driver headshots, team colours and
 * official meeting names. Verified 2026-12-15: `/drivers?session_key=<key>` returns
 * `headshot_url` (media.formula1.com), `team_colour` (hex without '#'), `name_acronym`, `driver_number`.
 * Historical data is free/no key (~3 req/s); we make a handful of calls per season.
 */
export const OPENF1_REF_ID = "openf1";

const SessionSchema = z.object({
  session_key: z.number(),
  session_name: z.string(),
  session_type: z.string().nullish(),
  date_start: z.string(),
  meeting_key: z.number(),
  year: z.number().nullish(),
  is_cancelled: z.boolean().nullish(),
});
const DriverSchema = z.object({
  driver_number: z.number(),
  name_acronym: z.string().nullish(),
  first_name: z.string().nullish(),
  last_name: z.string().nullish(),
  team_name: z.string().nullish(),
  team_colour: z.string().nullish(),
  headshot_url: z.string().nullish(),
  country_code: z.string().nullish(),
});
const MeetingSchema = z.object({
  meeting_key: z.number(),
  meeting_name: z.string(),
  meeting_official_name: z.string().nullish(),
  date_start: z.string(),
  circuit_short_name: z.string().nullish(),
  gmt_offset: z.string().nullish(),
  is_cancelled: z.boolean().nullish(),
});

export interface OpenF1DriverRef extends RawDriver {
  teamName: string | null;
  teamColour: string | null;
}
export type OpenF1Meeting = z.infer<typeof MeetingSchema>;

export class OpenF1ReferenceProvider implements MotorsportDataProvider {
  readonly id = OPENF1_REF_ID;
  readonly displayName = "OpenF1 (reference: headshots, team colours)";
  readonly capabilities = { championships: ["F1"] as ChampionshipCode[], drivers: true };
  readonly licenceNote = "Unofficial, not affiliated with Formula 1. Historical data free without key; real-time requires a paid account.";

  constructor(private readonly base = env().OPENF1_BASE_URL.replace(/\/$/, "")) {}

  private async get<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> {
    return cached(`motorsport:openf1:${path}`, 3600, async () => {
      const raw = await fetchJson<unknown>(`${this.base}/${path}`, { provider: this.id, minIntervalMs: 400, timeoutMs: 20_000 });
      const parsed = schema.safeParse(raw);
      if (!parsed.success) throw new ProviderError(this.id, `unexpected payload for ${path}`, undefined, false);
      return parsed.data;
    });
  }

  /** Latest non-cancelled race session that has started, for a year. */
  async latestRaceSessionKey(year: number, now = new Date()): Promise<number | null> {
    const sessions = await this.get(`sessions?year=${year}&session_name=Race`, z.array(SessionSchema));
    const past = sessions.filter((s) => !s.is_cancelled && Date.parse(s.date_start) <= now.getTime());
    past.sort((a, b) => a.date_start.localeCompare(b.date_start));
    return past.at(-1)?.session_key ?? null;
  }

  async getMeetings(year: number): Promise<OpenF1Meeting[]> {
    return this.get(`meetings?year=${year}`, z.array(MeetingSchema));
  }

  async getSeasonDrivers(championship: ChampionshipCode, year: number): Promise<OpenF1DriverRef[]> {
    if (championship !== "F1") return [];
    const key = await this.latestRaceSessionKey(year);
    if (key == null) return [];
    const drivers = await this.get(`drivers?session_key=${key}`, z.array(DriverSchema));
    return drivers.map((d) => ({
      externalId: String(d.driver_number),
      firstName: d.first_name ?? "",
      lastName: d.last_name ?? "",
      code: d.name_acronym ?? null,
      carNumber: d.driver_number,
      imageUrl: d.headshot_url || null,
      teamName: d.team_name ?? null,
      teamColour: normaliseHex(d.team_colour),
    }));
  }
}
