# Apex Motorsport: Design System

Owner: UI/UX agent. Live reference: `/styleguide`. Tokens: `src/app/globals.css`. Fonts: `src/app/fonts.ts`. Primitives: `src/components/ui/*` (barrel: `@/components/ui`).

## 1. Principles

1. **Broadcast precision.** The UI borrows from timing towers and lower thirds: hairline rules, slanted tabs, team-colour bars, mono tabular numbers. It should feel engineered, not decorated.
2. **Editorial restraint.** Big type, generous imagery and dense grids that still read in order. Hierarchy comes from type and rules. Boxes, shadows and colour do not carry it.
3. **One signal.** `accent` (red-orange) appears at most once or twice per view: the primary CTA, the active tab, the live state. Series colours (F1/F2/F3) and team colours give context. They are not decoration.
4. **Honest data.** Missing values render `—`, `UnavailableState` or a hatched placeholder. Never show a fake image, number or "live" state. Fixtures always carry `FixtureBadge`.
5. **Dark first, sharp geometry.** Radii are 2px (`rounded-sm`) by default, 4px for controls if needed, and 8px (`rounded-lg`) only for the top of mobile bottom-sheets. No pills, no blobs.

## 2. Tokens (names are a contract; values may be tuned)

| Group | Tokens | Notes |
|---|---|---|
| Surfaces | `surface-0` page · `surface-1` panels · `surface-2` raised/controls · `surface-3` hover/active | Never pure black. Layer with +1 per level of nesting at most. |
| Lines | `line` hairline · `line-strong` control borders | 1px only. |
| Ink | `ink-1` primary · `ink-2` secondary · `ink-3` meta · `ink-4` non-text | See contrast table. |
| Signal | `accent` (text/icons/indicators) · `accent-strong` (filled bg + white text) · `accent-ink` | |
| Series | `f1` `f2` `f3` | Badges, top bars, chart series. |
| Status | `live` `ok` `warn` `danger` `fixture` | `live` only when data is truly live. |
| Timing | `timing-best` (purple) · `timing-pb` (green) · `timing-slower` (yellow) | Sector/lap classification only. |
| Tyres | `tyre-soft/medium/hard/inter/wet` | Use `<TyreBadge>`. |
| Overlay | `scrim` (dialog backdrop) · `focus` (focus ring colour) | |
| Shadow | `shadow-hairline` · `shadow-raised` · `shadow-overlay` | Shadows only for floating layers (popover, dialog). |
| Radius | `rounded-sm` 2px · `rounded-md` 4px · `rounded-lg` 8px | |
| Easing | `ease-apex` (UI ease-out) · `ease-snap` (sheets) · `ease-in-out-apex` (on-screen movement) | |
| Animation | `animate-live-pulse` · `animate-sweep` | |
| CSS vars (`:root`) | `--dur-1` 120ms · `--dur-2` 180ms · `--dur-3` 240ms · `--scrim-bottom/left/full` · `--page-max` 1440px · `--page-gutter` · `--header-h` 56px · `--z-sticky/popover/overlay/toast` | |

### Contrast (WCAG 2.x, measured, not estimated)

| Foreground | on surface-0 | surface-1 | surface-2 | surface-3 | Allowed use |
|---|---|---|---|---|---|
| ink-1 `#f2f4f7` | 18.2 | 17.4 | 16.3 | 14.8 | everything |
| ink-2 `#a7afbc` | 9.1 | 8.7 | 8.1 | 7.4 | body/secondary text |
| ink-3 `#808998` | 5.7 | 5.4 | 5.1 | 4.6 | meta, labels, ≥ 11px (AA everywhere) |
| ink-4 `#454d59` | 2.4 | 2.3 | 2.1 | 1.9 | **non-text only**: disabled glyphs, rules |
| accent `#ff3b1f` | 5.6 | 5.4 | 5.0 | 4.6 | text, icons, indicators |
| f1 `#e10600` as text | 4.0 | 3.9 | 3.6 | 3.3 | large/bold text only; prefer `ChampionshipBadge` |
| f2 / f3 as text | 5.6 / 9.7 | | | | ok |

- White on `accent` is 3.6:1, so it is large text only. **Filled controls with small text use `accent-strong` (4.8:1)**. `Button variant="primary"` already does.
- F2/F3 badges use dark text (5.6 / 9.7). The F1 badge uses white (5.0).
- Focus ring: 2px `focus` (accent) outline with a 2px offset. It reaches ≥ 5:1 against all surfaces.

## 3. Typography

| Role | Face | Why |
|---|---|---|
| Display | **Saira** (variable, `wdth` 50–125, `wght`, roman + italic) | Squared, technical letterforms with a timing-graphics feel. The width axis gives condensed headlines and compact numerals from one file. Base headings use `wdth 82`. |
| Body / UI | **Inter Tight** (variable) | Highly legible on dark surfaces and tighter than Inter, so it sits well beside a condensed display face in dense layouts. |
| Data | **JetBrains Mono** (variable) | Tabular figures, a slashed zero, and a clear 1/l/I distinction for lap times and gaps. |

Wiring: `import { fontVariables } from "@/app/fonts"` → `<html className={fontVariables}>` (Frontend owns the root layout). That sets `--font-display-family`, `--font-sans-family` and `--font-mono-family`, which `@theme` maps to `font-display`, `font-sans` and `font-mono`.

### Type scale (utilities, not `text-*`, so tailwind-merge never confuses them with colours)

| Utility | Spec | Use |
|---|---|---|
| `type-hero` | Saira 800 italic, wdth 75, uppercase, 40→88px fluid, lh .92 | homepage lead, race hero |
| `type-h1` | Saira 800 italic, wdth 78, uppercase, 32→56px | page titles, driver name |
| `type-h2` | Saira 700, wdth 82, uppercase, 24→34px | section titles |
| `type-h3` | Saira 700, wdth 85, 20px | sub-sections, panel titles |
| `type-headline` | Saira 600, wdth 88, 18px, sentence case | news card headlines |
| `type-body` | Inter Tight 15/1.6 | prose (base body is already this) |
| `type-eyebrow` | Mono 11px caps +0.18em, ink-3 | kicker above titles |
| `type-meta` | Mono 11px, ink-3 | timestamps, sources, captions |
| `type-data` | Mono 13px tabular, slashed zero | lap times, gaps, points |
| `type-number` | Saira 800 italic, wdth 75, tabular | big stats (size with `text-4xl` etc.) |

Width presets: `stretch-compressed` (62), `stretch-condensed` (75), `stretch-semi` (88) and `stretch-normal` (100). `tabular` turns on tabular figures for any face.

Rules: headlines are uppercase and italic **only** at h1/hero. News headlines are sentence case. Never set body copy in the display face. Every changing number is tabular.

## 4. Spacing, grid and layout

- Base unit is 4px. Common rhythm: 8 / 12 / 16 / 24 / 40 / 64. Section spacing is `py-12` (48px) on desktop and `py-8` on mobile. Avoid empty bands larger than 96px.
- Container: `page-container` (max 1440px, fluid gutter 16→40px).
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
- **Card**: sharp and hairline. For a whole-card link, put the `<a>` in `CardTitle` with `after:absolute after:inset-0` and give the Card `interactive`. Never nest interactive elements inside a stretched link, except when they sit above it with `relative z-10`.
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
| Hairline rules and `divide-line` to separate | Shadowed rounded cards for every block |
| Team colour as 2–3px bars (`team-bar`, `TeamBarCell`, `Tag color`) | Team colour fills behind text |
| One accent per view | Accent on every link, icon and border |
| Mono tabular numerals for times/points | Proportional figures in tables |
| Gradients only as image scrims (`scrim-*`) | Decorative gradients, purple AI glows |
| `glass` only for overlays (sticky header, chrome over imagery) | Frosted panels in normal flow |
| Uppercase italic display for h1/hero | Uppercase body copy or headlines everywhere |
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
