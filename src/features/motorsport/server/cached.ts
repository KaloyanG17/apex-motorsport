"use cache";
/**
 * Cache Components wrappers for pages (next.config `cacheComponents: true`).
 * Every export is a cached server function: arguments form the cache key, lifetime is cacheLife("hours")
 * (revalidate hourly), and all entries carry the "motorsport" tag, invalidated by POST /api/ingest/motorsport.
 * Sync is hourly-ish at most, so hourly revalidation matches data freshness.
 */
import { cacheLife, cacheTag } from "next/cache";
import type { ChampionshipCode } from "@/contracts/common";
import * as svc from "./index";

function life() {
  cacheLife("hours");
  cacheTag("motorsport");
}

export async function cListDrivers(championship: ChampionshipCode, season?: number) {
  life();
  return svc.listDrivers({ championship, season });
}
export async function cGetDriverProfile(slug: string) {
  life();
  return svc.getDriverProfile(slug);
}
export async function cListTeams(championship: ChampionshipCode, season?: number) {
  life();
  return svc.listTeams({ championship, season });
}
export async function cGetTeamProfile(slug: string) {
  life();
  return svc.getTeamProfile(slug);
}
export async function cListMeetings(championship: ChampionshipCode, season?: number) {
  life();
  return svc.listMeetings({ championship, season });
}
export async function cListMeetingsAtCircuit(circuitSlug: string) {
  life();
  return svc.listMeetingsAtCircuit(circuitSlug);
}
export async function cGetMeeting(slug: string) {
  life();
  return svc.getMeeting(slug);
}
export async function cGetUpcomingMeetings(limit: number, championship?: ChampionshipCode) {
  life();
  return svc.getUpcomingMeetings({ limit, championship });
}
export async function cGetStandings(championship: ChampionshipCode, season: number, kind: "DRIVER" | "TEAM", afterRound?: number) {
  life();
  return svc.getStandings(championship, season, kind, afterRound);
}
export async function cGetCurrentSeason(championship: ChampionshipCode) {
  life();
  return svc.getCurrentSeason(championship);
}
export async function cListSeasons(championship: ChampionshipCode) {
  life();
  return svc.listSeasons(championship);
}
/** Server "now" captured inside the cache scope, so past/upcoming labels match the cached data. */
export async function cNow() {
  life();
  return new Date().toISOString();
}
