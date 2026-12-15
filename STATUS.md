# Project status & dependency overview

Maintained by the Lead Architect. Updated at each integration point.

## Milestones
| Milestone | State |
|---|---|
| M1 Foundation (scaffold, schema, migrations, FTS, contracts, infra, tokens, primitives) | ✅ done — commit `7c1387d` |
| M2 Parallel build (8 agents) | 🔄 in progress |
| M3 Integration (typecheck/lint/test/build, e2e smoke) | ⏳ |
| M4 Hardening (perf, a11y, mobile, deploy) | ⏳ |

## Workstreams (M2)
| Agent | Scope | Depends on | State |
|---|---|---|---|
| 1 Frontend architecture | shell, nav, providers, search, home, url-state | news + motorsport server APIs (§4), auth `/api/me` | 🔄 |
| 2 UI/UX | tokens, fonts, primitives, styleguide, DESIGN.md | — | 🔄 |
| 3 News | RSS ingestion, dedupe, entity tagging, filters, /news | motorsport entities in DB (for tagging) | 🔄 |
| 4 Motorsport data | Jolpica/OpenF1 reference sync, F2/F3 fixtures, profiles, races, standings | — | 🔄 |
| 5 Three.js | studio, procedural helmet/car, circuit scene, telemetry replay, /experience | CircuitLayout + telemetry (Live), drivers (Motorsport) | 🔄 |
| 6 Live | OpenF1 sessions/timing/telemetry, layouts, SSE, /live | driver number→slug mapping (Motorsport) | 🔄 |
| 7 Backend | auth, user prefs/feeds/bookmarks/follows APIs, worker, health | news/motorsport job functions | 🔄 |
| 8 QA | vitest integration, Playwright e2e, continuous checks, QA_REPORT.md | everyone | 🔄 |

## Deferred to M4 (schema round — needs migration + sync changes)
- `SessionResult.teamEntryId` (team at time of result; today resolved via entry dates).
- `DriverSeasonEntry.stint` + unique `(driverId, seasonId, teamEntryId, stint)` — non-contiguous returns to the same team (e.g. Lawson 2026 RB→Red Bull→RB).
- `Circuit.timeZone` (IANA) replacing `lib/circuit-timezones.ts`.
- `Standing` unique key `NULLS NOT DISTINCT` (team rows); today delete-then-insert per (season, round).
- Auth: `AuthSession.lastUsedAt/userAgent` + `@@index([expiresAt])`, `User.emailVerifiedAt`, `PasswordResetToken` model.
- Optional: Draco decoder to `public/draco/` for official compressed GLBs.

## Known external limitations
- F2/F3: no public/licensed data API → roster/calendar are labelled dev fixtures; results/standings shown as unavailable.
- OpenF1 real-time requires a paid account → off-season/default mode is HISTORICAL, clearly labelled.
- No licensed 3D team/helmet assets → procedural representative models, labelled.
- Local dev uses embedded PostgreSQL (no Docker on this machine); Redis optional (memory cache fallback).
