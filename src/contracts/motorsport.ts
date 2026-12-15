/**
 * SHARED CONTRACT — normalised motorsport DTOs returned by src/features/motorsport services
 * and consumed by pages, the 3D layer and the live layer.
 */
import type { ChampionshipCode, Provenance } from "./common";

export interface DriverSummary {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  code: string | null;
  nationality: string | null;
  imageUrl: string | null;
  championship: ChampionshipCode | null; // current season's championship
  carNumber: number | null;
  team: TeamSummary | null; // current team
  provenance: Provenance;
}

export interface TeamSummary {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  primaryColor: string; // hex
  secondaryColor: string | null;
  championship: ChampionshipCode | null;
}

export interface CareerSeason {
  year: number;
  championship: ChampionshipCode;
  team: TeamSummary;
  carNumber: number | null;
  position: number | null; // final/current championship position
  points: number | null;
  wins: number;
}

export interface DriverProfile extends DriverSummary {
  dateOfBirth: string | null;
  biography: string | null;
  socials: { x?: string; instagram?: string; website?: string; wikipedia?: string } | null;
  career: CareerSeason[]; // ordered newest first; one row per season-team entry
  recentResults: ResultRow[];
}

export interface TeamProfile extends TeamSummary {
  fullName: string | null;
  base: string | null;
  foundedYear: number | null;
  history: string | null;
  drivers: DriverSummary[]; // current season line-up
  seasons: { year: number; championship: ChampionshipCode; entryName: string; position: number | null; points: number | null }[];
  provenance: Provenance;
}

export type SessionTypeCode =
  | "PRACTICE_1" | "PRACTICE_2" | "PRACTICE_3"
  | "SPRINT_QUALIFYING" | "SPRINT" | "QUALIFYING" | "RACE";

export interface SessionSummary {
  id: string;
  type: SessionTypeCode;
  name: string;
  startsAt: string;
  endsAt: string | null;
  status: "SCHEDULED" | "LIVE" | "FINISHED" | "CANCELLED" | "DELAYED";
}

export interface CircuitSummary {
  id: string;
  slug: string;
  name: string;
  locality: string | null;
  country: string | null;
  lengthKm: number | null;
  turns: number | null;
}

export interface MeetingSummary {
  id: string;
  slug: string;
  championship: ChampionshipCode;
  season: number;
  round: number;
  name: string;
  country: string | null;
  startDate: string;
  endDate: string;
  circuit: CircuitSummary;
  sessions: SessionSummary[];
  provenance: Provenance;
}

export interface ResultRow {
  position: number | null;
  driver: Pick<DriverSummary, "id" | "slug" | "firstName" | "lastName" | "code">;
  team: Pick<TeamSummary, "slug" | "name" | "primaryColor"> | null;
  status: "CLASSIFIED" | "DNF" | "DNS" | "DSQ" | "NC";
  points: number;
  gridPosition: number | null;
  laps: number | null;
  timeMs: number | null;
  gapMs: number | null;
  bestLapMs: number | null;
  meeting?: Pick<MeetingSummary, "slug" | "name" | "round" | "season">;
  sessionType?: SessionTypeCode;
}

export interface StandingRow {
  position: number;
  points: number;
  wins: number;
  driver?: Pick<DriverSummary, "slug" | "firstName" | "lastName" | "code">;
  team: Pick<TeamSummary, "slug" | "name" | "primaryColor"> | null;
}

export interface StandingsTable {
  championship: ChampionshipCode;
  season: number;
  kind: "DRIVER" | "TEAM";
  afterRound: number;
  rows: StandingRow[];
  provenance: Provenance;
}
