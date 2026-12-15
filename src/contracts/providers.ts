/**
 * SHARED CONTRACT — provider interfaces. Every external integration implements one of these.
 * Providers return RAW-NORMALISED records (with external ids). Persistence + ExternalRef mapping
 * happens in the feature's sync service, never inside the provider.
 */
import type { ChampionshipCode } from "./common";
import type { NewsCategory } from "./news";

export interface ProviderCapabilities {
  championships: ChampionshipCode[];
  calendar?: boolean;
  results?: boolean;
  standings?: boolean;
  drivers?: boolean;
  teams?: boolean;
  liveTiming?: boolean;
  telemetry?: boolean;
  news?: boolean;
}

export interface ProviderBase {
  /** stable slug, used as ExternalRef.provider */
  readonly id: string;
  readonly displayName: string;
  readonly capabilities: ProviderCapabilities;
  /** licence/terms summary shown on /about/data-sources */
  readonly licenceNote: string;
}

// ── News ──
export interface RawArticle {
  externalId: string;
  url: string;
  title: string;
  excerpt: string | null; // provider-permitted excerpt ONLY, trimmed to <= 300 chars
  imageUrl: string | null;
  author: string | null;
  publishedAt: Date;
  categoryHint?: NewsCategory;
  championshipHint?: ChampionshipCode | null;
  rawTags?: string[];
}

export interface NewsProvider extends ProviderBase {
  fetchLatest(signal?: AbortSignal): Promise<RawArticle[]>;
}

// ── Motorsport data ──
export interface RawDriver {
  externalId: string;
  firstName: string;
  lastName: string;
  code?: string | null;
  nationality?: string | null;
  dateOfBirth?: string | null;
  carNumber?: number | null;
  teamExternalId?: string | null;
  imageUrl?: string | null;
}
export interface RawTeam {
  externalId: string;
  name: string;
  nationality?: string | null;
  primaryColor?: string | null;
}
export interface RawCircuit {
  externalId: string;
  name: string;
  locality?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}
export interface RawSession {
  externalId: string;
  type: string; // provider label, mapped by sync service
  name: string;
  startsAt: string;
  endsAt?: string | null;
}
export interface RawMeeting {
  externalId: string;
  round: number;
  name: string;
  officialName?: string | null;
  country?: string | null;
  startDate: string;
  endDate: string;
  circuit: RawCircuit;
  sessions: RawSession[];
}
export interface RawResult {
  driverExternalId: string;
  teamExternalId?: string | null;
  position: number | null;
  grid?: number | null;
  status: string;
  points: number;
  laps?: number | null;
  timeMs?: number | null;
  fastestLapMs?: number | null;
}
export interface RawStanding {
  position: number;
  points: number;
  wins: number;
  driverExternalId?: string;
  teamExternalId?: string;
}

export interface MotorsportDataProvider extends ProviderBase {
  getSeasonDrivers?(championship: ChampionshipCode, year: number): Promise<RawDriver[]>;
  getSeasonTeams?(championship: ChampionshipCode, year: number): Promise<RawTeam[]>;
  getCalendar?(championship: ChampionshipCode, year: number): Promise<RawMeeting[]>;
  getRaceResults?(championship: ChampionshipCode, year: number, round: number): Promise<RawResult[]>;
  getDriverStandings?(championship: ChampionshipCode, year: number): Promise<{ afterRound: number; rows: RawStanding[] }>;
  getTeamStandings?(championship: ChampionshipCode, year: number): Promise<{ afterRound: number; rows: RawStanding[] }>;
}

/** Thrown by providers; sync services map these to ProviderSync.lastError and API UPSTREAM_UNAVAILABLE. */
export class ProviderError extends Error {
  constructor(
    public readonly provider: string,
    message: string,
    public readonly status?: number,
    public readonly retryable = true,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "ProviderError";
  }
}
