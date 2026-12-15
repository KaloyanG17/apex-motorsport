import "server-only";

/**
 * Public server API of the motorsport feature (ARCHITECTURE §4). Plain async functions reading the DB;
 * they use `new Date()`, so under Cache Components call them from a `"use cache"` scope or behind
 * <Suspense>. Page-ready cached wrappers live in `./cached` (`"use cache"` + cacheLife("hours") + tag "motorsport").
 */
export { listDrivers, getDriverProfile, type DriverProfileView } from "./drivers";
export { listTeams, getTeamProfile, type TeamProfileView } from "./teams";
export { listMeetings, listMeetingsAtCircuit, getMeeting,getUpcomingMeetings, getCurrentWeekend, type MeetingDetail } from "./meetings";
export { getStandings, getCurrentSeason, listSeasons } from "./seasons";
export { searchEntities } from "./search";
export { runMotorsportSync, type SyncReport, type MotorsportSyncOptions } from "../sync/sync";
export { seedMotorsport } from "../sync/seed";
export { weekendPhase, type WeekendPhase } from "../lib/calendar";
export const MOTORSPORT_CACHE_TAG = "motorsport";
