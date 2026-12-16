<a href="https://apex-motorsport-kg.vercel.app"><img src="docs/cover.jpg" alt="Apex Motorsport: F1, F2 and F3 news, results and live timing, built with Next.js 16, Prisma and Postgres full-text search" width="100%"></a>

<p align="center">
  <a href="https://apex-motorsport-kg.vercel.app"><img src="https://img.shields.io/badge/Live%20demo-apex--motorsport--kg.vercel.app-d02e23?style=for-the-badge&logo=vercel&logoColor=white&labelColor=101421" alt="Live demo"></a>
  <a href="docs/deck.pdf"><img src="https://img.shields.io/badge/Slide%20deck-PDF-555555?style=for-the-badge&labelColor=101421" alt="Slide deck (PDF)"></a>
  <img src="https://img.shields.io/badge/Next.js%2016-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma">
  <img src="https://img.shields.io/badge/Postgres-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="Postgres">
  <img src="https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js">
</p>

**Apex Motorsport** puts F1, F2 and F3 news from 15 publisher feeds in one place, de-duplicated and tagged by driver, team and race, next to results, standings, live timing and a 3D garage. It was built in two days by a lead architect and 8 AI agents working in parallel, each owning its own part of the codebase.

---

## 01 · What it does

- **One news feed for three series.** RSS from 15 publishers is pulled every 30 minutes. Each story shows a headline and a short excerpt and links back to the original.
- **Pick your grid.** On `/news`, tap drivers, teams and races to filter. Match *any* or *all* of them, exclude what you don't want, and share the URL ([pick-board.tsx](src/features/news/components/pick-board.tsx)).
- **Full-text search** over headlines and excerpts, using Postgres `tsvector` ([migrations](prisma/migrations)).
- **Drivers, teams, races and standings** for 78 drivers, 34 teams and 68 race weekends, with F1 data synced from Jolpica.
- **Live timing** from OpenF1, streamed with Server-Sent Events.
- **3D garage** of cars, helmets and circuits in React Three Fiber.

## 02 · Tagging a story to the right driver

"Norris" in a headline should tag Lando Norris. "Verstappen" in an F2 feed, or "Jos Verstappen", should not tag Max. The tagger in [entities.ts](src/features/news/lib/entities.ts) handles this:

- An **alias dictionary built from the database**: full names, surnames, nicknames ("Checo"), team short names, circuits and venues.
- **Ambiguous surnames** such as Russell or Sainz only count when a racing term or another resolved entity is nearby.
- **Namesakes are blocked**, so fathers and team owners with the same surname don't tag the driver.
- **Championship fit**: a driver who doesn't race in the feed's series is dropped, and a mention in the title scores higher than one in the excerpt.

## 03 · One story, once

The same story often appears on several sites. [ingest.ts](src/features/news/sync/ingest.ts) skips URLs that are the same after canonicalisation (tracking parameters and `www` removed), and groups near-duplicate titles from different publishers using a title signature and similarity check in [text.ts](src/features/news/lib/text.ts). A near-duplicate is still stored, with `duplicateOfId` pointing at the original, so the feed shows it once.

Filters combine with **AND across groups** (drivers, teams, races, series) and **ANY or ALL within a group**, with exclusions on top. The query builder is [filter-where.ts](src/features/news/lib/filter-where.ts), covered by 23 integration tests in [filter-where.test.ts](src/features/news/lib/filter-where.test.ts).

## 04 · Honest data

- Every data panel shows its **source and when it was last updated**.
- F2 and F3 have no public results API, so their rosters are **labelled as fixtures** and their results show as unavailable rather than made up.
- **Live means live.** Without fresh OpenF1 data, timing is shown as historical and is never labelled LIVE ([hub.ts](src/features/live/server/hub.ts)).
- 3D models are labelled **"Representative model — not an official team asset"**.

## 05 · How an agent swarm built it

The project went from an empty repo to a deployed site in two days. A lead architect agent laid the foundation, then 8 agents built the features in parallel. The rules they followed are in [ARCHITECTURE.md](ARCHITECTURE.md), the milestone tracker is [STATUS.md](STATUS.md), and the QA agent's findings are in [QA_REPORT.md](QA_REPORT.md).

| Phase | Who | What |
| --- | --- | --- |
| M1 · Foundation | Lead architect | Next.js scaffold, Prisma schema, full-text search migration, design tokens, UI primitives, and the **frozen shared contracts** in [src/contracts](src/contracts) |
| M2 · Features | 8 agents in parallel | Frontend architecture · UI/UX · News · Motorsport data · Three.js · Live · Backend · QA |
| M3 · Integration | Lead + QA | Merged the agents' work, applied their requested changes to shared files, then ran typecheck, lint, tests and build |
| M4 · Hardening | Lead | Performance, accessibility, mobile layout, deployment |

How 8 agents worked at once without breaking each other's code:

- **Each agent owned its own file paths** and edited nothing outside them.
- **Contracts were frozen.** Zod schemas and types in `src/contracts`, the Prisma schema and `package.json` could only be changed by the lead. Agents asked for changes as exact diffs in their report.
- **No shared commands.** Agents didn't run install, build, dev or migrations. They typechecked, linted and tested only their own paths, and could write data to the database but never change its schema.
- **A fixed report format.** Each agent finished with a 9-part report: what it completed, files changed, dependencies, blockers, assumptions, unfinished work, issues found in testing, and the exact diffs it needed in shared files.
- **QA didn't fix other agents' code.** It wrote the test harness (266 unit and integration tests, API contract checks, auth tests, 102 Playwright end-to-end tests) and reported findings ranked P0 to P2 for the owning agent to fix.

## 06 · Stack

| Layer | Tools |
| --- | --- |
| Frontend | Next.js 16 App Router (Cache Components), React 19, Tailwind CSS 4, Framer Motion, Zustand, TanStack Query |
| 3D and live | React Three Fiber, drei, Server-Sent Events, OpenF1 |
| Data | Prisma 7, PostgreSQL with full-text search, Zod |
| Hosting | Vercel, Supabase Postgres, Vercel Schedules for news ingestion and data sync ([vercel.json](vercel.json)) |
| Testing | Vitest, Playwright |

## 07 · Run it locally

```bash
npm install
cp .env.example .env    # dev-only placeholder values
npm run db:start        # embedded Postgres on port 54329; leave it running
npm run db:deploy       # in a second terminal
npm run db:seed
npm run dev
```

No API keys are needed: news comes from public RSS feeds and F1 data from the public Jolpica and OpenF1 APIs. Run `npm run worker:once` to pull news and data once, and `npm test` for the test suite.

---

<p align="center"><sub>Designed and built by <a href="https://github.com/KaloyanG17">Kaloyan Gaydarov</a> · <a href="https://www.linkedin.com/in/kaloyan-gaydarov/">LinkedIn</a></sub></p>
