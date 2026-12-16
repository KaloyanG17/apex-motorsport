# Apex Motorsport: Design System

Owner: UI/UX agent. Live reference: `/styleguide`. Tokens: `src/app/globals.css`. Fonts: `src/app/fonts.ts`. Primitives: `src/components/ui/*` (barrel: `@/components/ui`).

## 0. Direction — "Paddock Pop" (Dec 2026)

The visual language was re-themed from a dark "broadcast" look to a bright, illustrated poster style,
inspired by playful illustrated award-winning sites the product owner pointed to. Nothing was copied: the
illustrations (clouds, race car, flag, tyre, trophy, stopwatch, balloons, stars) are original inline SVGs in
`src/components/decor/*`. Token **names** are unchanged, so every component re-themed through CSS variables.

## 1. Principles

1. **Stickers on paper.** Content sits on white cards with a thick navy outline (2–2.5px), rounded corners
   (14–28px) and a hard offset shadow down-left (`-4px 4px 0 #101421`). Use the `sticker` / `sticker-sm` utilities,
   `sticker-hover` for the bouncy lift, and `tilt-grid` for the playful alternating tilt on card grids (desktop only).
2. **Night sky bands.** Feature bands use `.starry .theme-night` (navy with CSS stars) between `<CloudEdge>`
   dividers. `.theme-night` re-maps every colour token for its subtree; `.theme-day` maps them back (white cards on the sky).
3. **Pills, not boxes.** Buttons, chips, toggles, search fields and tabs are fully rounded with a 2px navy outline.
   Primary = race red + white text, secondary = white + navy text, both with the hard offset shadow.
4. **Honest data (unchanged).** Missing values render `—`, `UnavailableState` or a hatched placeholder. Never a fake
   image, number or "live" state. Fixtures always carry `FixtureBadge`. Doodles are decoration only (`aria-hidden`).
5. **Motion with restraint.** Doodles bob gently (`<Floaty>`, 5s); hover uses `--ease-bounce`. All of it is
   disabled under `prefers-reduced-motion`.

## 2. Tokens (names are a contract; values may be tuned)

| Group | Tokens | Notes |
|---|---|---|
| Surfaces | `surface-0` paper `#fff6e5` · `surface-1` card white · `surface-2` cream inset · `surface-3` hover | Night values under `.theme-night`. |
| Lines | `line` (dashed dividers inside cards) · `line-strong` (navy outlines) | 2px+ outlines. |
| Ink | `ink-1` navy `#101421` · `ink-2` · `ink-3` · `ink-4` non-text | |
| Signal | `accent` race red `#d02e23` · `accent-strong` | |
| Series | `f1` red (white text) · `f2` sky blue (navy text) · `f3` green (navy text) | |
| Pop | `night` `sun` `sun-soft` `sky` `grass` `lilac` `pink` `mint` `salmon` | Chips, panels, doodles. |
| Status / timing / tyres | unchanged names; day values darkened for contrast on paper | |
| Shadow | `shadow-sticker-sm/sticker/sticker-lg` · `shadow-overlay` | Hard offset, no blur. |
| Radius | `rounded-sm` 8 · `rounded-md` 14 · `rounded-lg` 22 · `rounded-xl` 32 · pills 999 | |
| Easing | `ease-apex` · `ease-snap` · `ease-bounce` (hover lifts) | |
| Animation | `animate-live-pulse` · `animate-sweep` · `animate-bob` · `animate-drift` · `animate-twinkle` | |

### Contrast (WCAG 2.x, computed)

| Pair | Ratio |
|---|---|
| ink-1 / ink-2 / ink-3 on paper | 17.1 / 9.4 / 5.6 |
| accent text on paper · white on accent (buttons, F1 badge) | 4.8 · 5.1 |
| navy on F2 badge · navy on F3 badge | 6.4 · 7.7 |
| night: ink-1 / ink-2 / ink-3 on `#0b1233` | 18.3 / 12.5 / 7.6 |

Focus ring: 3px `focus` (accent) outline, 3px offset.

## 3. Typography

| Role | Face | Use |
|---|---|---|
| Poster | **Luckiest Guy** (`font-poster`) | `type-hero`, big numerals (`type-number`), hero news headlines. Uppercase only. |
| Display | **Tilt Warp** (`font-display`) | h1–h4, card titles. Chunky, rounded, friendly. |
| Script | **Caveat** (`font-script`) | Hand-written eyebrows ("the grid", "coming up"), one per section, never for data. |
| Body / UI | **Inter** (`font-sans`) | Body copy, controls; bold/extra-bold for buttons and chips. |
| Data | **JetBrains Mono** (`font-mono`) | Lap times, gaps, tabular timing. |

Synthetic italics and width settings from the previous direction are neutralised globally for display faces.

## 3b. Search & filters

- `<HeroSearch>` (`src/components/search/hero-search.tsx`): the big pill search box → `/search`, with suggestion chips.
- `/search` supports `?type=drivers|teams|races|circuits|championships|news` tabs with per-type counts.
- `<FilterBar>` (`src/components/filters/filter-bar.tsx`): URL-synced (`router.replace`) debounced text search plus
  select/pill facets and removable active-filter chips. Used on `/drivers` (`q`, `team`, `nat`, `sort`), `/teams` (`q`)
  and `/races` (`q`, `status`). Filtering is server-side and pure (`src/features/motorsport/lib/list-filters.ts`, tested),
  so filtered views are shareable and render without JS.

### Type scale (utilities, not `text-*`, so tailwind-merge never confuses them with colours)

| Utility | Spec | Use |
|---|---|---|
| `type-hero` | Luckiest Guy, uppercase, 44→100px fluid, lh .9 | page titles, home hero |
| `type-h1` | Tilt Warp, uppercase, 34→60px | section heroes, driver name |
| `type-h2` | Tilt Warp, 26→38px | section titles |
| `type-h3` | Tilt Warp, 21px | sub-sections, panel titles |
| `type-headline` | Tilt Warp, 18px, sentence case | news card headlines |
| `type-script` | Caveat 700, 26→42px | hand-written eyebrows |
| `type-body` | Inter 15/1.6 | prose (base body is already this) |
| `type-eyebrow` | Inter 800 11px caps +0.16em, ink-3 | small kicker labels |
| `type-meta` | Inter 600 12px, ink-3 | timestamps, sources, captions |
| `type-data` | Mono 13px tabular, slashed zero | lap times, gaps, points |
| `type-number` | Luckiest Guy, tabular | big stats and round numbers |

Width presets (`stretch-*`) and `slant-*` are kept as harmless no-ops/pills so older markup stays valid. `tabular` turns on tabular figures for any face.

Rules: news headlines are sentence case. Never set body copy in a display face. Every changing number is tabular.

## 4. Spacing, grid and layout

- Base unit is 4px. Common rhythm: 8 / 12 / 16 / 24 / 40 / 64. Section spacing is `py-12` (48px) on desktop and `py-8` on mobile. Avoid empty bands larger than 96px.
- Container: `page-container` (max 1480px, fluid gutter 16→48px).
- Grid: `grid-editorial` has 4 columns on mobile, 8 at md (≥768) and 12 at lg (≥1024). Gaps are 16/20/24px. Children span with `col-span-*`.
- Density: data views (tables, timing) use 36–44px rows. Editorial views breathe more but stay ordered: align to the grid and separate with hairlines (`divide-line`, `border-line`) rather than gaps plus cards.

## 5. Motion

| Token | Duration | Easing | Use |
|---|---|---|---|
| `--dur-1` | 120ms | `ease-apex` | hover, press, colour |
| `--dur-2` | 180ms | `ease-apex` | chips enter/exit, tab indicator, tooltip, popover |
| `--dur-3` | 220–320ms | `ease-apex` (dialog) / `ease-snap` (sheet) | overlays |

- Animate only `opacity` and `transform`. Never animate layout-heavy properties in lists.
- Animate to clarify state changes (an item added or removed, which tab is active, where an overlay came from). Do not animate to decorate.
- **Do not animate**: data updates in timing tables (numbers just change; at most a 1-frame colour flash), page loads, scroll-triggered reveals, or anything that repeats more than once a second, except the live pulse.
- Use enter/exit pairs where exit is faster than enter. Scale never starts from 0 (min 0.92).
- Reduced motion: globals.css neutralises CSS animation. Framer components check `useReducedMotion()` and fall back to opacity or nothing.

## 6. Components (`@/components/ui`)

Server-safe: `primitives` (ChampionshipBadge, FixtureBadge, ProvenanceNote, Tag, SectionHeader, Skeleton, EmptyState, ErrorState, UnavailableState), Button, Card*, Panel, Input/Label/Field, Table*, StatBlock/StatGrid, PositionDelta, LiveDot, TyreBadge, Kbd, Spinner, Separator, ImageWithScrim.
Client (`"use client"`): Avatar, Tooltip, Chip/ChipGroup, Tabs*, SegmentedControl, Dialog/Sheet, MultiSelect/Combobox, CountdownTimer.

Usage notes:
- **Button**: one `primary` per view. `secondary` is the default. Icon-only buttons use `size="icon"` and **must** have `aria-label`. For links styled as buttons, use `<Link className={buttonVariants({...})}>`. `loading` keeps the width and sets aria-busy.
- **Card**: a sticker (outline + offset shadow). For a whole-card link, put the `<a>` in `CardTitle` with `after:absolute after:inset-0` and give the Card `interactive`. Never nest interactive elements inside a stretched link, except when they sit above it with `relative z-10`.
- **Panel**: titled `<section>` for sidebars and data modules. Pass `id` so the heading labels the region. `flush` lets tables run edge to edge.
- **Table**: put `<Th bar/>` and `<TeamBarCell color/>` first. Use `numeric` for figures and `position` for P-numbers. Use `stickyHeader` with `maxHeight` for long tables (the wrapper becomes a focusable region). `highlight` marks a followed driver.
- **MultiSelect**: keep `value` in URL state (`?drivers=a,b`). Use `group` for sections (F1 · Drivers). Set `imageUrl: null` to get an initials avatar, or leave it out for none. Set `name` to emit hidden inputs for GET forms. For remote search, use `onQueryChange` + `loading` (+ `filter={false}` if the server already filters).
- **SegmentedControl**: 2–4 exclusive options (ANY/ALL, Drivers/Teams). For more options use Tabs or a select.
- **Tabs**: in-page panels only. If each tab is its own URL, render a `<nav>` of links instead.
- **Dialog/Sheet**: controlled only. Sheets handle mobile filters (`side="right"`, or `"bottom"` on touch). Always give a `title` (use `hideTitle` to hide it visually).
- **Tooltip**: supplementary only. Never put the only path to information or an action in a tooltip.
- **LiveDot**: `tone="live"` only when `mode === "LIVE"`. Use `idle` for HISTORICAL.
- **StatBlock**: `value={null}` renders an em dash. Never substitute 0 for unknown.
- **ImageWithScrim**: `src` null gives a hatched placeholder. `alt=""` is correct when the headline describes the image. Use `priority` for the hero only.

## 7. Do / Don't

| Do | Don't |
|---|---|
| Sticker cards (outline + hard offset shadow), dashed dividers inside | Soft blurred drop shadows, hairline-only boxes |
| Team colour as a band on top of a card, dots or round swatches | Team colour fills behind small text |
| Pills for every control, 2px navy outline | Square inputs and buttons |
| Mono tabular numerals for times/points | Proportional figures in tables |
| Pop colours for chips/panels; night bands for feature sections | Neon glows, purple AI gradients |
| Original SVG doodles, `aria-hidden`, hidden on small screens if they crowd text | Copied illustrations or third-party characters |
| Script eyebrow + chunky display title | Script for data, buttons or long text |
| Lucide icons at 16px with `aria-hidden` next to text | Emoji, icon-only controls without labels |
| `—` / `UnavailableState` for missing data | Placeholder numbers, stock photos, "Live" when it isn't |

## 8. Layout patterns

**Homepage** (12-col):
- Row 1: lead story `col-span-12 lg:col-span-8` as `ImageWithScrim ratio="16/9" scrim="bottom"` with `type-h1`. Beside it, `lg:col-span-4` holds a "Breaking" list (hairline-divided headlines in `type-headline`).
- Row 2: the race-weekend strip with a `Panel` per championship (ChampionshipBadge, CountdownTimer, session list) in 3 × `col-span-4`.
- Row 3: latest news grid of 3–4 columns of Cards, with a `SectionHeader` on top.
- Row 4: standings snapshot (`Table dense`, top 10 with `TeamBarCell`) next to the trending drivers list (Avatar + name + count).

**News feed**:
- Desktop: a sticky filter rail at `lg:col-span-3` (MultiSelect drivers/teams/races, SegmentedControl ANY/ALL, ChipGroup of active filters, "Clear all") and a feed at `lg:col-span-9`.
- The first item is a wide card. After that, a list with a thumbnail on the left (4/3) and headline, excerpt and meta on the right, separated by `divide-line`.
- Mobile: a "Filters (n)" button opens a `Sheet`.
- Always show the result count and `ProvenanceNote` per source.

**Driver / team profile**:
- Hero: `ImageWithScrim scrim="left"` or a hatched block with the car number as a huge `type-number` in the team colour at 15% opacity. Name in `type-h1`, team Tag, ChampionshipBadge and a `team-bar-top` accent.
- Then a `StatGrid`, followed by `Tabs` (Overview · Results · Career · News · 3D).
- Career goes in a `Table` with a season column. Related news is a 3-column card grid.
- Show `ProvenanceNote` under the data.

**Race page**:
- Header: round eyebrow, GP name `type-h1`, circuit + dates `type-meta`, CountdownTimer or LiveDot.
- Session `Tabs` (FP1 … Race) each show a classification `Table` (Pos, bar, driver, team, laps, time/gap, tyre, pts) with PositionDelta.
- Side column (`lg:col-span-4`): circuit panel, weather, race control.
- F2/F3 without a licensed feed: `UnavailableState`, never fixture results.
