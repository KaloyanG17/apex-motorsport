# QA Report — Apex Motorsport (Agent 8, Testing & QA)

Living document. Each round = `npx tsc --noEmit` · `npx eslint src tests playwright.config.ts` · `npx vitest run`, plus a static review of landed code.
Ownership per ARCHITECTURE §3. QA does not fix other agents' code; items are assigned to the owner.

Severity: **P0** blocks build/merge or breaks a contract · **P1** wrong behaviour / gate failure · **P2** quality/nit.

---

## Test harness (QA-owned)

| Path | What |
|---|---|
| `playwright.config.ts` | baseURL `http://localhost:3100` (override `E2E_BASE_URL`); webServer `npx next dev -p 3100` **only when `E2E_START_SERVER=1`** (`reuseExistingServer: true`); projects `chromium-desktop` (1440×900) + `mobile-pixel7`; trace/video/screenshot kept on failure; global teardown deletes `qa-e2e-*` users |
| `tests/helpers/db.ts` | test PrismaClient (PrismaPg + `DATABASE_URL` via `dotenv/config`), `qaPrefix()`, far-future `qaYear()` (2900–2999) seasons, P2002 helper |
| `tests/helpers/modules.ts` | `tryImport/requireModule` with a non-literal specifier so missing modules don't break `tsc` but still fail the test with a clear message; route discovery |
| `tests/helpers/next-scope.ts` | **Runs route handlers inside a real Next request scope under Vitest** (work + workUnit async storage, `createRequestStoreForAPI`), so `cookies()/headers()/connection()` work and `Set-Cookie` is returned. Uses `next/dist` internals pinned to 16.5.x; degrades to skip if Next changes them |
| `tests/helpers/route.ts` | `callRoute()` (NextRequest, params Promise, console capture), `expectEnvelope()`, cookie jar |
| `tests/integration/news-filter.test.ts` | 23 tests encoding `contracts/news.ts` semantics (ANY/ALL, AND across categories, excludes, duplicates hidden, championship, date range, publishers, minRelevance, q, total, cursor pagination + stability under concurrent insert, the spec example) |
| `tests/integration/schema.test.ts` | DB invariants: driver team change across seasons + mid-season move, ExternalRef uniqueness, SavedFeed/Bookmark uniqueness, user cascade, FTS trigger insert/update with `websearch_to_tsquery` |
| `tests/integration/api-contract.test.ts` | Auto-discovers every `src/app/api/**/route.ts`; envelope on every GET, unknown-slug → 404, `/api/news` Zod → 400 (6 cases), search, health, live status honesty, SSE content type, `/api/me/*` → 401, auth body validation → 400, ingest endpoints reject missing/wrong bearer (401/403). Prints missing routes |
| `tests/integration/auth.test.ts` | signup (httpOnly cookie, no hash leak) → duplicate 409 → wrong pw 401 → login → `/api/me` → feeds create / invalid filter 400 / dup 409 / list / stored JSON → bookmark (+repeat, unknown 404/400, list) → logout (new **and old** cookie rejected server-side) |
| `tests/e2e/*.spec.ts` | navigation (8 sections, desktop bar + mobile menu, Esc/focus return, `?c=` scope persists, 404), search (Ctrl+K, `/`, arrows+Enter → driver page, empty state, mobile icon), news multi-filter (UI pick 2 drivers + race, chips, count, URL, reload, remove chip, ANY→ALL, empty state + clear, link-out rel), entities (driver profile + lazy 3D/WebGL fallback + "Representative model", fixture badge, race page, F2/F3 never fabricated, standings, toggle), live honesty vs `/api/live/status`, auth (UI + HTTP API), quality (no console errors + own a11y audit on 10 pages, keyboard, mobile overflow) — 102 tests across 2 projects |

All test data is `qa-`-prefixed, `isFixture=true`, and deleted in `afterAll` (verified: 0 leaked rows after runs). Championship rows F1/F2 are **upserted** (`code` unique) and never deleted — Lead's seed must upsert too.

---

## Round 1 — 2026-12-15 14:40 (early: only scaffold + Backend auth landed)

- tsc: 5 errors (4 src, 1 QA — fixed). eslint: 1 error, 3 warnings. vitest: 99 pass / 3 fail / 36 skip; news-filter suite fails (module missing, expected).

## Round 2 — 2026-12-15 21:00

- **tsc: 14 errors** · **eslint: 6 errors, 3 warnings** · **vitest: 174 pass / 3 fail / 34 skip, 2 failing files** (news-filter: `@/features/news/server` missing; api-contract: `/api/search` can't load).
- Backend: **all auth / user-data / schema tests green** (incl. session revocation on logout).

### Findings by agent

#### Frontend Architecture
| Sev | Where | Issue |
|---|---|---|
| P1 | `src/components/layout/use-live-status.ts:40` | TS2367 `LiveStatus` vs `"missing"` sentinel comparison has no overlap — the type of `query.state.data` doesn't include the sentinel (file was mid-edit; recheck) |
| P1 | `src/components/layout/home/motorsport-sections.tsx:138`, `news-sections.tsx:97`, `:200` | eslint `react-hooks/purity` **error**: `Date.now()` in render of async Server Components (after `connection()`, so semantically OK, but it fails the lint gate). Pass `now` from one place or compute in a helper/`"use cache"` boundary, or disable per-line with justification |
| P1 | `src/components/layout/home/news-sections.tsx:274,278,281` | implicit `any` (cascade from missing `@/features/news/server` types) — resolves when News lands |
| P0 (dep) | `src/app/api/search/run-search.ts:2-3` | imports `@/features/motorsport/server` and `@/features/news/server` which don't exist yet → `/api/search` 500s at load; 3 failing tests. Resolves when News + Motorsport publish `server/index.ts` |
| info | `src/app/layout.tsx:34`, `src/app/(site)/page.tsx:22-23` | `LayoutProps`/`PageProps` not found — these are generated by Next typegen; **Lead: run `npx next typegen`** (or dev/build) before tsc gate. Not an agent bug |

#### Live Telemetry
| Sev | Where | Issue |
|---|---|---|
| P1 | `src/features/live/components/use-live-session.ts:57` | TS2345 `LiveSessionState` passed to `setState<LiveSessionView>` |
| P1 | `src/features/live/components/use-live-session.ts:86` | eslint `react-hooks/purity` error (impure call during render, `nearWindow` → `Date.now()`) |
| P1 | `src/app/(site)/live/page.tsx:24` | eslint `react-hooks/error-boundaries` error (JSX constructed inside a try/catch-like path); rendering is otherwise correct (ErrorState, no invented data) |
| P2 | `src/features/live/lib/normalise.ts:5`, `server/sessions.ts:178`, `server/hub.ts:150` | unused import / unused `_drs` / unused expression warnings |
| P2 | `src/app/api/live/status/route.ts` | `cached` 20 s + `s-maxage=20, stale-while-revalidate=30` → after a session ends the nav could keep showing LIVE for up to ~70 s. Acceptable but consider shorter SWR while `mode=LIVE` |
| P2 | `src/app/api/live/stream/route.ts` | not wrapped in `handle()`; it has its own try/catch — verify validation errors return the `{ok:false}` envelope (test covers once a session is reachable) |
| ✅ | `lib/normalise.ts` `determineMode` | LIVE only when in window **and** newest data < 60 s; hub downgrades LIVE→HISTORICAL when stale. Honest. `/api/live/status` returns `{mode, sessionKey, sessionName, meetingName, startsAt}` (no provenance — documented summary) |
| ✅ | providers | all OpenF1 calls via `fetchJson` (`@/server/http`), Zod schemas in `providers/openf1-schemas.ts`; all live routes use `handle()` + Zod (except status: no input) |

#### Three.js
| Sev | Where | Issue |
|---|---|---|
| P1 | `src/features/three/core/hooks.ts:99` | eslint error `react-hooks/use-memo`: deps not an array literal (`useMemo(factory, deps)`). The `eslint-disable` comment targets the wrong rule |
| P1 | `src/features/three/models/helmet.tsx:81` | TS2345 readonly tuple literal types too narrow (`theta: readonly [-1, 1]` vs `[-1.2, 1.2]`) — widen to `readonly [number, number]` |
| ✅ | `lib/livery.ts:42` | `AUTHENTICITY_LABEL = "Representative model — not an official team asset"` (e2e asserts `/representative model/i`) |

#### UI/UX
| Sev | Where | Issue |
|---|---|---|
| P2 | `src/components/ui/segmented-control.tsx:79` (round 1) | `aria-description` not supported on `role=radio` — use `aria-describedby` |

#### News
| Sev | Where | Issue |
|---|---|---|
| P0 | `src/features/news/server` | **not landed** → `queryNews` contract suite (23 tests) fails with `[QA] module not found: @/features/news/server`. Also missing `/api/news`, `/api/ingest/news`. Home + search depend on it |

#### Motorsport Data
| Sev | Where | Issue |
|---|---|---|
| P0 | `src/features/motorsport/server/index.ts` | **not landed** (only `drivers.ts`, `mappers.ts`, `seasons.ts`) → blocks `/api/search` and home weekend section. Missing `/api/motorsport/*`, `/api/ingest/motorsport`, pages drivers/teams/races/championships |
| ✅ | `sync/fixtures.ts` | header + code: fixtures are roster/calendar only, `isFixture=true, source="fixture"`; **no results/standings/stats fixtured** |
| ✅ | providers | Jolpica + OpenF1 reference via `fetchJson` with throttling |

#### Backend
| Sev | Where | Issue |
|---|---|---|
| ✅ | auth/user routes | all integration tests green; `server-only` present; Zod on bodies; httpOnly cookie; logout revokes `AuthSession` row (old cookie rejected); no password hash in responses |
| info | `src/app/api/me/route.ts` | anonymous `GET /api/me` → `200 {user:null}` (documented; tests accept it) |

### Static review checklist (round 2)
- `export const revalidate/dynamic/fetchCache/dynamicParams` (forbidden with `cacheComponents: true`): **none found** ✅
- Request-time data under `<Suspense>`: home sections + `/live` wrap each async section in `<Suspense>` ✅
- `"use client"` files importing `@/server/*`, `@/features/*/server` or the Prisma client: **none** ✅
- Server modules missing `import "server-only"` (`src/server/**`, `src/features/*/server/**`): **none** ✅
- Raw `fetch(` to providers outside `@/server/http`: **none** (client `fetch` only via `components/providers/fetch-json.ts` to own API) ✅
- `href="#"` / no-op `onClick`: **none** ✅
- Non-`NEXT_PUBLIC_` env in client files: **none** ✅
- Historical data labelled LIVE: **none** ✅ (see Live)
- F2/F3 results/standings fabricated: **none** ✅

---

## Round 3 — 2026-12-15 21:05 (Motorsport server + routes, News server landed)

- **tsc: 3 errors** (from 14) · **eslint: 1 error, 1 warning** (from 6/3) · **vitest: 204 pass / 5 fail** → after QA test fixes + News landing: **news-filter 23/23 ✅**, api-contract 30+13 pass, only `/api/search` (3 tests) failing.
- Resolved since round 2: Frontend purity lint errors, `use-live-status` TS2367, Live `use-live-session` TS2345 + purity, `live/page.tsx` error-boundaries lint, Three `helmet.tsx` TS2345, typegen-related `LayoutProps/PageProps` no longer reported, UI `segmented-control` a11y warning.
- QA changes this round: live routes that call OpenF1 by default (`session`, `sessions`, `drivers`, `telemetry`, `stream`) moved out of the generic GET sweep (they timed out at 30 s on the network — **not an app bug**) and replaced by 7 deterministic Zod → 400 tests; added 7 `/api/motorsport/*` tests (Zod 400s, F2/F3 standings never fabricated, fixture provenance). E2E selectors aligned with landed header: `nav[aria-label=Primary]` in `<header>`, toggle "Open menu" → dialog "Site menu".

### New / open findings

| Agent | Sev | Where | Issue |
|---|---|---|---|
| News | P1 | `src/features/news/providers/rss.ts:73` | TS2339 `Property '_' does not exist on type 'never'` — `item.categories` typed too narrowly by rss-parser; cast via `unknown` first (it already does at the array level — the inner narrowing makes `c` `never`) |
| News | P0 (until landed) | `src/app/api/news/route.ts`, `src/app/api/ingest/news/route.ts`, `src/app/(site)/news/**` | not landed → 7 `/api/news` contract tests skipped; news e2e will 404 (skips) |
| Frontend | P0 (dep) | `src/app/api/search/run-search.ts:3`, `home/news-sections.tsx:7` | still import `@/features/news/server` — **now exists on disk**; recheck next round (likely resolved) |
| Three | P1 | `src/features/three/core/hooks.ts:99` | eslint `react-hooks/use-memo` error still open (2 rounds) |
| Motorsport | P2 | `src/features/motorsport/server/teams.ts:28` | unused `_pos` warning |
| Motorsport | P2 | `src/features/motorsport/server/cached.ts` | `"use cache"` module without `import "server-only"`; protected transitively via `./index`, but add it explicitly for the convention |
| Motorsport | info | pages | `drivers/page.tsx` landed with Suspense + Provenance/Fixture badges; `teams`, `races`, `championships` index pages and `drivers/[slug]` not yet present (only loading/error) |
| Live | ✅ | live routes | all 6 routes reject bad input with a 400 envelope, no provider call (`stream` too) |
| Motorsport | ✅ | `/api/motorsport/*`, `/api/ingest/motorsport` | envelope ✅, Zod 400s ✅, ingest rejects missing/wrong/Basic auth ✅, F2/F3 standings → null (no rows) ✅, `unavailable.tsx` "Never fixtured" ✅ |
| News | ✅ | `queryNews` | full contract suite green: ANY/ALL, AND across categories, excludes, dups hidden, championships, date range, publishers, minRelevance, q, total, cursor pagination + stability under concurrent insert, spec example |

Static checklist (round 3): no segment config ✅ · no client→server imports ✅ · all `server/` modules have `server-only` (or `"use cache"` + transitive) ✅ · no `href="#"`/no-op handlers ✅ · no client secrets ✅ · LIVE honesty ✅ · no fabricated F2/F3 results/standings ✅. Missing `loading`/`error` for `news`, `experience`, `search` (pending those sections landing).

## Round 4 — 2026-12-15 21:10 (News API + ingest landed)

- **tsc: 0 errors ✅** · **eslint: 1 error, 1 warning** · **vitest: 21/21 files, 252 passed, 0 failed, 5 skipped** (skips = routes with no GET export + an obsolete "no ingest routes" placeholder).
- `/api/search` now green (News + Motorsport landed). `/api/news`, `/api/news/[id]` (unknown id → 404), `/api/news/facets`, `/api/ingest/news` + `/api/ingest/motorsport` (reject missing/wrong/Basic auth) all pass the envelope contract.
- RSS TS2339 (News) resolved.

### Open findings after round 4

| Agent | Sev | Where | Issue |
|---|---|---|---|
| Three.js | **P1** | `src/features/three/core/hooks.ts:99` | eslint `react-hooks/use-memo` **error** — the only remaining lint error, open 3 rounds; blocks a clean `eslint src` gate. The existing `eslint-disable-next-line react-hooks/exhaustive-deps` targets the wrong rule |
| Three.js / Motorsport | **P1** | `src/app/(site)/drivers/[slug]/page.tsx:156` | Driver profile has **no 3D helmet yet** (TODO waiting on `HelmetShowcase` export from `@/features/three` + `getHelmetSpec` in `@/features/three/server`). E2E `entities.spec.ts › driver profile … 'Representative model'` will fail until wired (Lead: integration item) |
| News | P2 (contract decision for Lead) | `src/app/api/news/route.ts` + `src/lib/url-state/news-filter.ts` | Invalid filter values (`driverMode=SOMETIMES`, `c=F9`, `minRelevance=5`, `from=yesterday`, `categories=GOSSIP`) are **silently dropped** by the lenient URL parser before Zod, so the API returns 200 with a *wider* result set instead of 400 (§5 "Zod at every boundary"). Safe (never applied), friendly for shared URLs, but an API client gets no signal. Tests accept 400 **or** "dropped and visible in `appliedFilter`". Suggest: API uses strict `NewsFilterSchema` on raw params; pages keep the lenient parser |
| Motorsport | P2 | `src/features/motorsport/server/teams.ts:28` | unused `_pos` warning |
| Motorsport | P2 | `src/app/(site)/drivers/[slug]/page.tsx:111` | remote headshot `<img>` has `referrerPolicy`+`alt` ✅ but no `loading="lazy"` (above the fold, acceptable) |
| News | info | `src/app/(site)/news/**` | **news pages not landed yet** → `news-filter.spec.ts` (E2E) will skip on 404; News UI selectors in that spec are role/label-based guesses (combobox/button named "Drivers"/"Races", chip remove buttons "Remove …", result count "N articles", mode radio "All") — **News agent: please match or tell QA** |
| Frontend | info | `news`, `experience`, `search` sections | no `loading.tsx`/`error.tsx` yet (check after landing) |

### Summary counts (open, after round 4)

| Agent | P0 | P1 | P2 | Notes |
|---|---|---|---|---|
| Frontend Architecture | 0 | 0 | 0 | all round-2 errors fixed |
| UI/UX | 0 | 0 | 0 | round-1 a11y warning fixed |
| News | 0 | 0 | 1 (+news UI pending) | `queryNews` contract 23/23 ✅ |
| Motorsport Data | 0 | 0 | 3 | F2/F3 honesty ✅ |
| Three.js | 0 | 2 | 0 | lint error; helmet not wired into driver page |
| Live Telemetry | 0 | 0 | 2 | status cache window; stream envelope (validation verified ✅) |
| Backend | 0 | 0 | 0 | all auth/user tests ✅ |

Not yet verifiable without a server: all E2E (102 tests) — see "Integration run" below.

---

## Integration run (Lead)

```bash
npx playwright install chromium          # installed browser cache has chromium-1148, @playwright/test 1.66 needs a newer build
npx next typegen                         # generates LayoutProps/PageProps (tsc relies on it in a clean checkout)
npx vitest run                           # needs DATABASE_URL, AUTH_SECRET, INGEST_TOKEN from .env and Postgres running (npm run db:start)
npx next dev -p 3100                     # terminal 1 (or: E2E_START_SERVER=1 npx playwright test)
npx playwright test                      # terminal 2; E2E_BASE_URL overrides target; report in playwright-report/
```
E2E needs seeded data: drivers `max-verstappen`, `george-russell`, an F1 Las Vegas meeting (`f1-<year>-las-vegas`), some ingested news, F2 fixtures. Global teardown removes `qa-e2e-*@example.test` users.
(`test-results/` and `playwright-report/` are already in `.gitignore`.)
