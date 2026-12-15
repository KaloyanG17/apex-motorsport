# Apex Motorsport — Architecture & Team Contract

Lead Architect: orchestrator session. This file is the single source of truth for structure, ownership and contracts.
**Read it fully before writing code.** Then read `AGENTS.md` (Next.js 16 has breaking changes — consult `node_modules/next/dist/docs/` before writing route/layout/caching code).

## 1. Stack (installed — do NOT add dependencies without reporting why)

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript strict · Tailwind v4 (CSS-first `@theme` in `src/app/globals.css`) ·
Prisma 7 (`prisma-client` generator → `src/generated/prisma`, pg driver adapter) · PostgreSQL · ioredis (optional) ·
Zod 4 · TanStack Query 5 · Zustand 5 · Framer Motion · three + @react-three/fiber 9 + drei 10 · rss-parser · jose + bcryptjs (auth) ·
lucide-react icons · date-fns · Vitest · Playwright.

Local dev DB: `npm run db:start` (embedded real PostgreSQL 17 on port 54329, data in `.pgdata/`). Already running during this build.
Prisma client import: `import { db } from "@/server/db"` (server only). Enums/types: `import { ... } from "@/generated/prisma/client"` or `@/generated/prisma/enums`.

## 2. Data providers — research summary & decisions

| Domain | Provider | Coverage | Limits / licence | Decision |
|---|---|---|---|---|
| F1 calendar, results, standings, drivers, teams, history (1950→) | **Jolpica F1 API** (Ergast successor) `api.jolpi.ca/ergast/f1` | F1 only | Free, no key. Burst 4 req/s, ~500 req/h sustained. Non-commercial-friendly; attribute. | Primary F1 reference source. Sync into DB on a schedule; never call per page view. |
| F1 sessions, timing, laps, stints, pits, positions, car telemetry (~3.7 Hz), location, race control, weather (2023→) | **OpenF1** `api.openf1.org/v1` | F1 only | Historical data free, no key (rate-limited ~3 req/s, 30/min burst rules may apply). **Real-time data requires a paid OpenF1 account**. Unofficial; not affiliated with F1. | Live + telemetry provider. Without paid live access, show latest completed session labelled HISTORICAL. |
| F2 / F3 calendar, results, standings | **None public.** fiaformula2.com / fiaformula3.com have no documented API; scraping violates ToS. | — | Requires a licensed feed (e.g. commercial sports-data vendors) | Provider interface ready (`MotorsportDataProvider`). Until licensed: seed **clearly-labelled dev fixtures** for roster/calendar only (`isFixture=true`). **Never fixture results/standings/stats** → show `UnavailableState`. |
| News | Publisher **RSS** feeds (formula1.com, Autosport, Motorsport.com, The Race, RaceFans, FIA, PlanetF1 …) | Mixed | Display headline + short excerpt (≤300 chars, as provided in feed) + image as provided + link-out with attribution. Never full text. Respect robots/ToS; poll ≥10 min. | `NewsProvider` RSS adapter per source, configurable in `NewsSource` table. Licensed APIs plug in via same interface. |
| Weather | OpenF1 `weather` (session-scoped) | F1 | as above | Use for race pages where available. |
| 3D assets | No licensed team/helmet models available | — | Team liveries/helmets are IP | **Procedural REPRESENTATIVE models** with team colours, always labelled "Representative model". `HelmetAsset/CarAsset.modelUrl` supports official GLBs later. |
| Circuit layouts | Derived from OpenF1 `location` samples (x,y,z of a car over a lap) | F1 2023→ | as OpenF1 | Build centreline from a fastest lap's location data; store in `CircuitAsset.layout`; label source. |

Rule: **never fabricate** results, news, stats or "live" state. Missing → `UnavailableState`/`EmptyState` + last-updated time.

## 3. Folder structure & ownership

Only the owner edits files in their area. Need a change elsewhere? Put it in your final report under "Requested changes" — the Lead Architect applies it.

```
prisma/schema.prisma, prisma/migrations/        Backend agent (schema FROZEN this round; request changes in report)
prisma/seed.ts                                   Lead (orchestrates feature seeds)
scripts/worker.ts                                Backend agent (runs feature jobs on intervals)
src/contracts/*                                  Lead — shared types. READ-ONLY for agents.
src/server/{db,env,cache,logger,http,api}.ts     Lead — shared infra. READ-ONLY (extend via new files).
src/server/auth/**, src/server/users/**          Backend agent
src/app/api/auth/**, src/app/api/me/**           Backend agent
src/app/(site)/account/**, src/app/(site)/login/**, src/app/(site)/signup/**   Backend agent (UI using shared primitives)

src/app/layout.tsx, src/app/(site)/layout.tsx, src/app/(site)/page.tsx (home),
src/app/(site)/search/**, src/app/api/search/**, not-found/error/loading at root,
src/components/layout/**, src/components/providers/**, src/lib/url-state/**      Frontend Architecture agent

src/components/ui/**, src/app/globals.css (token VALUES), src/app/fonts.ts,
src/app/(site)/styleguide/**                     UI/UX agent

src/features/news/**, src/app/(site)/news/**, src/app/api/news/**, src/app/api/ingest/news/**   News agent
src/features/motorsport/**, src/app/(site)/{drivers,teams,races,championships}/**, src/app/api/motorsport/**, src/app/api/ingest/motorsport/**   Motorsport Data agent
src/features/three/**, src/app/(site)/experience/**                                               Three.js agent
src/features/live/**, src/app/(site)/live/**, src/app/api/live/**                                  Live Telemetry agent
tests/** (e2e, integration), playwright.config.ts                                                  QA agent
Colocated unit tests `src/features/<x>/**/*.test.ts` — owned by that feature's agent.
```

Feature-internal layout (recommended):
```
src/features/<x>/
  server/        "server-only" services, queries (export public API from server/index.ts)
  providers/     external adapters implementing src/contracts/providers.ts
  sync/          ingestion/sync jobs + idempotent seed.ts
  components/    React components (client ones marked "use client")
  lib/           pure logic (unit-tested)
```

## 4. Public service APIs (the cross-team contract)

Agents build against these signatures. Home/search (Frontend) and 3D/live (cross-feature) import them.

**`@/features/news/server`** (News)
- `queryNews(filter: NewsFilter, page: PageInput): Promise<NewsFeedPage>`
- `getArticle(id: string): Promise<(ArticleCard & { related: ArticleCard[] }) | null>`
- `getHomeNews(): Promise<{ featured: ArticleCard | null; breaking: ArticleCard[]; latest: ArticleCard[]; trending: ArticleCard[] }>`
- `getTrendingDrivers(opts: { limit: number; championship?: ChampionshipCode; days?: number }): Promise<(EntityRef & { articleCount: number })[]>`
- `getEntityNews(kind: "driver"|"team"|"meeting", slug: string, limit: number): Promise<ArticleCard[]>`
- `searchArticles(q: string, limit: number): Promise<ArticleCard[]>`
- `runNewsIngestion(): Promise<{ sources: number; inserted: number; duplicates: number; errors: string[] }>`
- `seedNewsSources(db)` in `sync/seed.ts`

**`@/features/motorsport/server`** (Motorsport Data)
- `listDrivers(opts: { championship?: ChampionshipCode; season?: number }): Promise<DriverSummary[]>`
- `getDriverProfile(slug: string): Promise<DriverProfile | null>`
- `listTeams(opts)` / `getTeamProfile(slug)` → `TeamSummary[]` / `TeamProfile | null`
- `listMeetings(opts: { championship?: ChampionshipCode; season?: number }): Promise<MeetingSummary[]>`
- `getMeeting(slug: string): Promise<(MeetingSummary & { results: Record<string, ResultRow[]> }) | null>`
- `getUpcomingMeetings(opts: { limit: number; championship?: ChampionshipCode }): Promise<MeetingSummary[]>`
- `getCurrentWeekend(): Promise<Partial<Record<ChampionshipCode, MeetingSummary | null>>>`
- `getStandings(championship, season, kind: "DRIVER"|"TEAM"): Promise<StandingsTable | null>`
- `getCurrentSeason(championship): Promise<number>`
- `searchEntities(q: string, limit: number): Promise<EntityRef[]>` (drivers, teams, meetings, circuits; pg_trgm indexes exist)
- `runMotorsportSync(opts?: { seasons?: number[] }): Promise<SyncReport>`
- `seedMotorsport(db)` in `sync/seed.ts`

**`@/features/live/server`** (Live)
- `getLatestSessionState(): Promise<LiveSessionState>` — LIVE / HISTORICAL / UNAVAILABLE, honestly labelled
- `getSessionState(sessionKey: string): Promise<LiveSessionState>`
- `getTelemetryLap(sessionKey: string, driverNumber: number, lap?: number): Promise<TelemetryLap | null>`
- `getCircuitLayout(circuitSlug: string): Promise<CircuitLayout | null>` (type exported from `@/features/live/server` or `@/features/three` — Live agent defines `CircuitLayout` in `src/features/live/lib/types.ts`; Three agent consumes)
- `getDriverSessionSnapshot(driverSlug: string): Promise<LiveTimingRow & {sessionName: string; mode: LiveSessionState["mode"]} | null>`
- SSE endpoint `GET /api/live/stream?session=<key>` emitting `LiveStreamEvent`.

**`@/features/three`** (Three.js) — client components, each **must be dynamically imported (`next/dynamic`, ssr:false)** by its consumers via exported wrappers in `src/features/three/index.ts`:
- `<HelmetShowcase driver={DriverSummary} spec={HelmetSpec} />`
- `<CarShowcase team={TeamSummary} spec={CarSpec} championship={ChampionshipCode} />`
- `<CircuitScene layout={CircuitLayout} cars?={{ code: string; color: string; progress: number }[]} />`
- `<TelemetryReplay layout={CircuitLayout} lap={TelemetryLap} color={string} />`
- server helper `getHelmetSpec(driverSlug)`, `getCarSpec(teamSlug, year)` reading `HelmetAsset`/`CarAsset` (fallback: derive representative spec from team colours).
- Every scene shows an authenticity label ("Representative model" unless `authenticity = OFFICIAL`).

**`@/server/auth`** (Backend)
- `getCurrentUser(): Promise<{ id; email; displayName } | null>` (reads httpOnly session cookie)
- `requireUser()` throws `ApiError("UNAUTHORIZED")`
- Routes: `POST /api/auth/signup|login|logout`, `GET/POST/DELETE /api/me/feeds`, `/api/me/bookmarks`, `/api/me/follows`, `GET/PUT /api/me/preferences`.
- Client hooks in `src/server/users/client.ts`? No — client hooks go in `src/components/providers/` (Frontend) calling those routes; Backend documents request/response shapes in its report.

## 5. Conventions

- **API envelope**: always `ok()/fail()/handle()` from `@/server/api`. Shapes in `@/contracts/common`.
- **Validation**: Zod at every boundary (query params, bodies, provider payloads, JSON columns).
- **Outbound HTTP**: only via `fetchWithRetry/fetchJson` in `@/server/http` (timeouts, retry, backoff, throttling).
- **Caching**: `cached(key, ttl, fn)` from `@/server/cache` for provider responses; Next route segment revalidation for pages (read the Next 16 caching docs; prefer simple `export const revalidate = N` / dynamic rendering as docs advise).
- **Server/client split**: `import "server-only"` in every server module. Never import `@/server/*` or `@/features/*/server` from `"use client"` files.
- **Params**: Next 16 `params`/`searchParams` are Promises — `await` them.
- **Provenance**: every data DTO has `provenance`; UI shows `<ProvenanceNote>`; fixtures show `<FixtureBadge>`.
- **States**: every data view has loading (`loading.tsx` or Skeleton), empty (`EmptyState`), error (`error.tsx`/`ErrorState`), unavailable (`UnavailableState`).
- **No dead buttons**: if an action isn't implemented, don't render it.
- **Naming**: components PascalCase files `kebab-case.tsx`; hooks `use-x.ts`; server services verbs `getX/listX/queryX/runX`.
- **Images**: `next/image` for local/known hosts; remote news images use `<img loading="lazy" referrerPolicy="no-referrer">` unless the host is in `next.config.ts` `images.remotePatterns` (Frontend owns next.config.ts; request hosts in report).
- **Shareable state**: filter state lives in the URL (`?drivers=max-verstappen,george-russell&meetings=f1-2025-las-vegas&driverMode=ANY`). Serialiser: `src/lib/url-state/news-filter.ts` (Frontend owns, News consumes; News may ALSO implement it first if absent — coordinate via report).
- **Championship context**: global championship scope via URL segment-less query `?c=F1,F2` persisted in a Zustand store (Frontend) so switching sections keeps it.

## 6. Design system (tokens are a contract)

Dark-first broadcast/editorial aesthetic. Tokens in `globals.css` `@theme`: `surface-0..3`, `line`, `line-strong`, `ink-1..3`, `accent`, `f1/f2/f3`, `live`, `ok`, `warn`, `fixture`, `tyre-*`, fonts `font-display/sans/mono`, radii `sm/md/lg` (sharp: ≤8px), ease `ease-apex`.
**Full design guide: `DESIGN.md`. Import UI from the barrel `@/components/ui`** (Card, Panel, Tabs, Chip, MultiSelect/Combobox, SegmentedControl, Dialog/Sheet, Tooltip, Avatar, StatBlock, Table/Th/Td/TeamBarCell, PositionDelta, LiveDot, TyreBadge, CountdownTimer, ImageWithScrim, Input/Field, Kbd, Spinner, Separator). Contrast rules: `text-f1` only for large/bold; filled buttons with small white text use `accent-strong`.
Shared primitives (`src/components/ui/primitives.tsx`, `button.tsx`): `ChampionshipBadge, FixtureBadge, ProvenanceNote, Tag, SectionHeader, Skeleton, EmptyState, ErrorState, UnavailableState, Button`. Props are stable; UI agent may restyle and add more primitives.
Avoid: big rounded cards, pill-everything, generic gradients, emoji. Prefer: hairline rules, condensed italic display type, tabular mono numerals, team-colour accent bars, large imagery, dense-but-ordered grids.

## 7. Parallel-work rules for agents

1. Stay inside your owned paths. Don't edit `src/contracts`, `src/server/{db,env,cache,logger,http,api}.ts`, `prisma/schema.prisma`, `package.json`.
2. Do **not** run `npm install`, `next build`, `next dev`, or `prisma migrate`. Typecheck with `npx tsc --noEmit` and only fix errors in your files (others are mid-flight). Lint with `npx eslint <your paths>`. Unit-test with `npx vitest run <your paths>`.
3. DB is live at `DATABASE_URL` in `.env`; you may read/write data (seeding/sync), never alter schema.
4. If you depend on another feature's server API that doesn't exist yet, code against the signature in §4 and note it.
5. Finish with the report format in §8.

## 8. Agent report format

1. Responsibility · 2. Completed · 3. Files created/modified · 4. Interfaces/dependencies required · 5. Blockers ·
6. Assumptions · 7. Unfinished · 8. Issues found in testing · 9. Requested changes to shared files (exact diffs).

## 9. Milestones

- **M1 Foundation** (Lead — done): scaffold, deps, schema + migrations + FTS, contracts, infra, tokens, primitives.
- **M2 Parallel build** (agents): Frontend shell · Design system · News ingestion+feed+filters · Motorsport sync+profiles · Backend auth+user data+worker · 3D infra+showcases · Live+telemetry.
- **M3 Integration** (Lead + QA): wire home/search, resolve requested changes, typecheck/lint/test/build, e2e smoke.
- **M4 Hardening**: perf, a11y, mobile, deployment.
