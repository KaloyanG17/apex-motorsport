import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import {
  Avatar,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardTitle,
  ChampionshipBadge,
  EmptyState,
  ErrorState,
  FixtureBadge,
  ImageWithScrim,
  Input,
  Field,
  Kbd,
  LiveDot,
  Panel,
  PositionDelta,
  ProvenanceNote,
  SectionHeader,
  Separator,
  Skeleton,
  Spinner,
  StatBlock,
  StatGrid,
  Table,
  TableBody,
  TableHead,
  Tag,
  Td,
  TeamBarCell,
  Th,
  Tr,
  TyreBadge,
  UnavailableState,
} from "@/components/ui";
import { ButtonLoadingDemo, CountdownDemo, FilterDemo, OverlayDemo, TabsDemo, TooltipDemo } from "./demos";
import { sampleResults, sampleTeams } from "./sample-data";

export const metadata: Metadata = {
  title: "Styleguide — Apex Motorsport",
  description: "Living design system: tokens, type and UI primitives.",
  robots: { index: false },
};

/* ---------------------------------------------------------------- helpers */

function luminance(hex: string) {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const SURFACE_0 = "#fff6e5";

const colorGroups: { name: string; tokens: { name: string; hex: string; note?: string }[] }[] = [
  {
    name: "Surfaces & lines (day)",
    tokens: [
      { name: "surface-0", hex: "#fff6e5", note: "paper page" },
      { name: "surface-1", hex: "#ffffff", note: "sticker cards" },
      { name: "surface-2", hex: "#fff0cf", note: "raised / insets" },
      { name: "surface-3", hex: "#ffe6ad", note: "hover" },
      { name: "line", hex: "#ecdfc2", note: "dashed dividers" },
      { name: "line-strong", hex: "#101421", note: "2–2.5px outlines" },
    ],
  },
  {
    name: "Ink",
    tokens: [
      { name: "ink-1", hex: "#101421", note: "primary" },
      { name: "ink-2", hex: "#3b4157", note: "secondary" },
      { name: "ink-3", hex: "#5c6276", note: "meta" },
      { name: "ink-4", hex: "#bdb4a1", note: "non-text only" },
    ],
  },
  {
    name: "Signal & series",
    tokens: [
      { name: "accent", hex: "#d02e23", note: "race red" },
      { name: "accent-strong", hex: "#b0261c" },
      { name: "f1", hex: "#d02e23", note: "white text" },
      { name: "f2", hex: "#2f9ff0", note: "navy text" },
      { name: "f3", hex: "#4cbf2e", note: "navy text" },
    ],
  },
  {
    name: "Pop palette (panels, chips, doodles)",
    tokens: [
      { name: "night", hex: "#0b1233", note: ".starry / .theme-night" },
      { name: "sun", hex: "#fdc902" },
      { name: "sun-soft", hex: "#ffd56f" },
      { name: "sky", hex: "#9fdcff" },
      { name: "grass", hex: "#b4ec8c" },
      { name: "lilac", hex: "#cdb0ff" },
      { name: "pink", hex: "#ffb0c4" },
      { name: "mint", hex: "#8fe6d8" },
      { name: "salmon", hex: "#ff8b6b" },
    ],
  },
  {
    name: "Status & timing",
    tokens: [
      { name: "live", hex: "#ff2d55" },
      { name: "ok", hex: "#1f9d55" },
      { name: "warn", hex: "#c77700" },
      { name: "danger", hex: "#d92d20" },
      { name: "fixture", hex: "#7c4dff" },
      { name: "timing-best", hex: "#8e3bf5", note: "purple" },
      { name: "timing-pb", hex: "#16a34a", note: "green" },
      { name: "timing-slower", hex: "#b98900", note: "yellow" },
    ],
  },
  {
    name: "Tyres",
    tokens: [
      { name: "tyre-soft", hex: "#ff3333" },
      { name: "tyre-medium", hex: "#ffd400" },
      { name: "tyre-hard", hex: "#f4f4f4" },
      { name: "tyre-inter", hex: "#39b54a" },
      { name: "tyre-wet", hex: "#0072c6" },
    ],
  },
];

function Section({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 py-12">
      <div className="mb-6 flex items-end justify-between gap-4 border-b border-line pb-3">
        <div>
          <p className="type-eyebrow mb-1.5">{eyebrow}</p>
          <h2 id={`${id}-h`} className="type-h2 text-ink-1">
            {title}
          </h2>
        </div>
        <a href="#top" className="type-meta hover:text-ink-1">
          ↑ Top
        </a>
      </div>
      {children}
    </section>
  );
}

function Specimen({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="type-eyebrow mb-3">{label}</p>
      {children}
    </div>
  );
}

const nav = [
  ["tokens", "Colour"],
  ["type", "Type"],
  ["motifs", "Motifs"],
  ["buttons", "Buttons"],
  ["badges", "Badges"],
  ["cards", "Cards"],
  ["data", "Data"],
  ["media", "Media"],
  ["filters", "Filters"],
  ["navigation", "Tabs"],
  ["overlays", "Overlays"],
  ["states", "States"],
] as const;

/* ---------------------------------------------------------------- page */

export default function StyleguidePage() {
  return (
    <div id="top" className="page-container pb-24 pt-10">
      <header className="border-b border-line pb-8">
        <div className="flex flex-wrap items-center gap-3">
          <ChampionshipBadge code="F1" />
          <ChampionshipBadge code="F2" />
          <ChampionshipBadge code="F3" />
          <span className="type-eyebrow">Design system · v1</span>
        </div>
        <h1 className="type-hero tick mt-8 text-ink-1">Apex styleguide</h1>
        <p className="mt-4 max-w-2xl text-ink-2">
          Living reference for tokens and primitives. Broadcast-graphics precision, editorial restraint. Every interactive
          demo below is functional. Sample drivers and teams on this page are <strong className="text-ink-1">fictional</strong>.
        </p>
        <nav aria-label="Styleguide sections" className="mt-6 flex flex-wrap gap-x-4 gap-y-2">
          {nav.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="font-mono text-xs uppercase tracking-[0.14em] text-ink-3 hover:text-ink-1">
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* ------------------------------------------------ tokens */}
      <Section id="tokens" eyebrow="Tokens" title="Colour">
        <div className="flex flex-col gap-10">
          {colorGroups.map((g) => (
            <div key={g.name}>
              <p className="type-eyebrow mb-3">{g.name}</p>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {g.tokens.map((t) => {
                  const c = contrast(t.hex, SURFACE_0);
                  return (
                    <li key={t.name} className="sticker-sm overflow-hidden rounded-[14px] bg-surface-1">
                      <div className="h-16 border-b-2 border-line-strong" style={{ backgroundColor: t.hex }} />
                      <div className="flex flex-col gap-0.5 p-3">
                        <code className="font-mono text-xs text-ink-1">{t.name}</code>
                        <span className="type-meta">
                          {t.hex} · <span className={c >= 4.5 ? "text-ink-2" : "text-ink-3"}>{c.toFixed(1)}:1</span>
                        </span>
                        {t.note && <span className="type-meta">{t.note}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <p className="type-meta">Ratios measured against surface-0. AA requires 4.5:1 for body text, 3:1 for large text and UI glyphs.</p>
        </div>
      </Section>

      {/* ------------------------------------------------ type */}
      <Section id="type" eyebrow="Tokens" title="Typography">
        <div className="flex flex-col divide-y divide-line">
          {(
            [
              ["type-hero", "Lights out", "Luckiest Guy · uppercase · 44–100px"],
              ["type-h1", "Title decider in the desert", "Tilt Warp · uppercase · 34–60px"],
              ["type-h2", "Championship standings", "Tilt Warp · 26–38px"],
              ["type-h3", "Sector analysis", "Tilt Warp · 21px"],
              ["type-headline", "Hartmann holds off Marchetti in a tense final stint", "Tilt Warp · 18px — news cards"],
              ["type-body", "Body copy is set in Inter at 15px with a 1.6 line height for long-form readability on warm paper.", "Inter 400 · 15/24"],
              ["type-eyebrow", "Round 14 · Qualifying", "Inter 800 · 11px · +0.16em caps"],
              ["type-meta", "Source jolpica · Updated 12 Mar 2026, 14:05 UTC", "Inter 600 · 12px"],
              ["type-data", "1:21.046   +0.208   57 L", "JetBrains Mono · 13px · tabular, slashed zero"],
            ] as const
          ).map(([cls, sample, spec]) => (
            <div key={cls} className="grid gap-2 py-5 md:grid-cols-[12rem_1fr] md:items-baseline">
              <div>
                <code className="font-mono text-xs text-ink-1">.{cls}</code>
                <p className="type-meta mt-0.5">{spec}</p>
              </div>
              <p className={`${cls} text-ink-1`}>{sample}</p>
            </div>
          ))}
          <div className="grid gap-2 py-5 md:grid-cols-[12rem_1fr] md:items-baseline">
            <div>
              <code className="font-mono text-xs text-ink-1">.type-number</code>
              <p className="type-meta mt-0.5">Stats · tabular display numerals</p>
            </div>
            <p className="type-number text-6xl text-ink-1">
              0123456789 <span className="text-accent">P1</span>
            </p>
          </div>
          <div className="grid gap-2 py-5 md:grid-cols-[12rem_1fr] md:items-baseline">
            <div>
              <code className="font-mono text-xs text-ink-1">.font-script</code>
              <p className="type-meta mt-0.5">Caveat · hand-written asides, eyebrows</p>
            </div>
            <p className="font-script text-3xl text-ink-2">Weekend preview, with feeling</p>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------ motifs */}
      <Section id="motifs" eyebrow="Utilities" title="Sticker motifs">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          <Specimen label=".sticker / .sticker-sm + .sticker-hover — cards">
            <div className="flex flex-col gap-4">
              <div className="sticker sticker-hover p-4 text-sm font-semibold text-ink-1">Hover me: lifts up-right</div>
              <div className="sticker-sm rounded-[14px] p-3 text-sm text-ink-2">Small sticker for nested tiles</div>
            </div>
          </Specimen>
          <Specimen label=".pill — chips, links, status">
            <div className="flex flex-wrap gap-2">
              <span className="pill bg-sun px-3 py-1 text-xs font-extrabold text-[#101421]">Full calendar</span>
              <span className="pill bg-surface-1 px-3 py-1 text-xs font-extrabold text-ink-1 shadow-[var(--shadow-sticker-sm)]">#4</span>
              <span className="pill bg-grass px-3 py-1 text-xs font-extrabold text-[#101421]">Completed</span>
              <span className="pill bg-[#101421] px-3 py-1 text-xs font-extrabold text-white">Selected</span>
            </div>
          </Specimen>
          <Specimen label=".tilt-grid — playful card tilts (md+)">
            <div className="tilt-grid grid grid-cols-2 gap-3">
              {["bg-sun-soft", "bg-sky", "bg-mint", "bg-pink"].map((c) => (
                <div key={c} className={`sticker-sm h-14 rounded-[14px] ${c}`} />
              ))}
            </div>
          </Specimen>
          <Specimen label=".slant-r / .slant-x — timing-tower tabs">
            <div className="flex flex-col gap-2">
              <span className="slant-r inline-flex h-8 w-fit items-center bg-ink-1 pl-3 font-display text-lg text-surface-0">
                P1 HAR
              </span>
              <span className="slant-x inline-flex h-8 w-fit items-center bg-accent-strong font-display text-sm uppercase text-white">
                Fastest lap
              </span>
            </div>
          </Specimen>
          <Specimen label=".team-bar — set --team">
            <div className="flex flex-col gap-1">
              {sampleTeams.slice(0, 4).map((t) => (
                <div
                  key={t.slug}
                  className="team-bar flex h-9 items-center bg-surface-1 pl-4 text-sm text-ink-1"
                  style={{ "--team": t.color } as CSSProperties}
                >
                  {t.name}
                </div>
              ))}
            </div>
          </Specimen>
          <Specimen label=".hatch — missing imagery / unavailable">
            <div className="hatch grid h-32 place-items-center rounded-[14px] border-2 border-line-strong">
              <span className="type-meta">No image supplied</span>
            </div>
          </Specimen>
          <Specimen label=".tick — accent tick above a heading">
            <h3 className="type-h3 tick mt-4 text-ink-1">Upcoming sessions</h3>
          </Specimen>
          <Specimen label=".glass — overlays only">
            <div className="hatch relative h-32 overflow-hidden rounded-[14px] border-2 border-line-strong">
              <div className="glass absolute inset-x-3 bottom-3 rounded-[10px] border-2 border-line-strong px-3 py-2 text-sm">
                Sticky header / over-image chrome
              </div>
            </div>
          </Specimen>
          <Specimen label="Timing colours">
            <div className="flex gap-4 type-data">
              <span className="text-timing-best">1:20.998</span>
              <span className="text-timing-pb">1:21.204</span>
              <span className="text-timing-slower">1:21.877</span>
            </div>
          </Specimen>
        </div>
      </Section>

      {/* ------------------------------------------------ buttons */}
      <Section id="buttons" eyebrow="Primitives" title="Buttons">
        <div className="flex flex-col gap-8">
          {(["primary", "secondary", "outline", "ghost", "danger", "link"] as const).map((v) => (
            <div key={v} className="flex flex-wrap items-center gap-3">
              <code className="w-24 font-mono text-xs text-ink-3">{v}</code>
              <Button variant={v} size="sm">
                Small
              </Button>
              <Button variant={v}>Default</Button>
              <Button variant={v} size="lg">
                Large
              </Button>
              <Button variant={v} disabled>
                Disabled
              </Button>
              <Button variant={v} loading>
                Loading
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <code className="w-24 font-mono text-xs text-ink-3">interactive</code>
            <ButtonLoadingDemo />
            <span className="type-meta">Click → loading for 1.6s (aria-busy, disabled, width preserved)</span>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------ badges */}
      <Section id="badges" eyebrow="Primitives" title="Badges, tags & indicators">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
          <Specimen label="ChampionshipBadge · FixtureBadge">
            <div className="flex flex-wrap items-center gap-2">
              <ChampionshipBadge code="F1" />
              <ChampionshipBadge code="F2" />
              <ChampionshipBadge code="F3" />
              <FixtureBadge />
            </div>
          </Specimen>
          <Specimen label="Tag (static) — with team colour">
            <div className="flex flex-wrap gap-2">
              <Tag>Technical</Tag>
              {sampleTeams.slice(0, 3).map((t) => (
                <Tag key={t.slug} color={t.color}>
                  {t.name}
                </Tag>
              ))}
            </div>
          </Specimen>
          <Specimen label="LiveDot">
            <div className="flex flex-wrap items-center gap-4">
              <LiveDot label="Live" />
              <LiveDot label="Historical" tone="idle" />
              <LiveDot label="Delayed" tone="warn" />
              <LiveDot label="Green flag" tone="ok" />
              <LiveDot srLabel="Live" />
            </div>
          </Specimen>
          <Specimen label="TyreBadge — accepts raw provider strings">
            <div className="flex flex-wrap items-center gap-3">
              {["SOFT", "MEDIUM", "HARD", "INTERMEDIATE", "WET", "unknown"].map((c) => (
                <TyreBadge key={c} compound={c} />
              ))}
              <TyreBadge compound="s" ageLaps={12} size="lg" showLabel />
            </div>
          </Specimen>
          <Specimen label="PositionDelta">
            <div className="flex items-center gap-4">
              <PositionDelta delta={3} />
              <PositionDelta delta={-2} />
              <PositionDelta delta={0} />
              <PositionDelta delta={null} />
            </div>
          </Specimen>
          <Specimen label="Avatar — initials fallback · broken src · code · team ring">
            <div className="flex items-center gap-4">
              <Avatar name="Lena Hartmann" color="#3671c6" size="lg" />
              <Avatar name="Kai Okafor" src="https://invalid.example/broken.jpg" color="#27f4d2" size="lg" />
              <Avatar name="Théo Marchetti" code="MAR" color="#e8002d" size="md" shape="circle" />
              <Avatar name="Unknown" size="sm" />
            </div>
          </Specimen>
          <Specimen label="Kbd · Spinner">
            <div className="flex items-center gap-4">
              <span className="flex gap-1">
                <Kbd>Ctrl</Kbd>
                <Kbd>K</Kbd>
              </span>
              <Spinner size="sm" />
              <Spinner />
              <Spinner size="lg" label="Loading timing data" className="text-accent" />
            </div>
          </Specimen>
          <Specimen label="Separator" className="md:col-span-2">
            <div className="flex flex-col gap-4">
              <Separator />
              <Separator label="Sprint weekend" />
              <div className="flex h-6 items-center gap-3 text-sm text-ink-2">
                Qualifying <Separator orientation="vertical" /> Sprint <Separator orientation="vertical" strong /> Race
              </div>
            </div>
          </Specimen>
          <Specimen label="ProvenanceNote">
            <div className="flex flex-col gap-2">
              <ProvenanceNote provenance={{ source: "jolpica", updatedAt: "2026-03-12T14:05:00.000Z", isFixture: false }} />
              <ProvenanceNote provenance={{ source: "fixture", updatedAt: null, isFixture: true }} />
            </div>
          </Specimen>
        </div>
      </Section>

      {/* ------------------------------------------------ cards */}
      <Section id="cards" eyebrow="Primitives" title="Cards & panels">
        <div className="grid-editorial">
          <Card interactive className="col-span-4 group">
            <ImageWithScrim src={null} alt="" ratio="16/9" zoomOnHover>
              <ChampionshipBadge code="F1" />
            </ImageWithScrim>
            <CardBody className="flex flex-col gap-2">
              <p className="type-eyebrow">Analysis · 6 min</p>
              <CardTitle>
                <a href="#cards" className="after:absolute after:inset-0">
                  Why the undercut failed: reading the pit window
                </a>
              </CardTitle>
              <p className="text-sm text-ink-2">Whole card is clickable via a stretched link; focus ring lands on the title link.</p>
            </CardBody>
            <CardFooter>
              <span>Sample Publisher</span>
              <span>2h ago</span>
            </CardFooter>
          </Card>
          <Card accent="#3671c6" className="col-span-4">
            <CardHeader eyebrow="Team" title="Northline Racing" action={<ChampionshipBadge code="F1" />} />
            <CardBody>
              <p className="text-sm text-ink-2">Card with team accent bar on the top edge (accent prop).</p>
            </CardBody>
          </Card>
          <Panel
            id="sg-panel"
            eyebrow="Round 4"
            title="Session schedule"
            className="col-span-4"
            actions={<LiveDot label="Live" />}
            footer="Times shown in your local zone"
          >
            <ul className="flex flex-col divide-y divide-line text-sm">
              {["Practice 1", "Qualifying", "Race"].map((s, i) => (
                <li key={s} className="flex justify-between py-2">
                  <span>{s}</span>
                  <span className="type-data text-ink-2">{["Fri 12:30", "Sat 16:00", "Sun 15:00"][i]}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </Section>

      {/* ------------------------------------------------ data */}
      <Section id="data" eyebrow="Primitives" title="Data display">
        <div className="flex flex-col gap-10">
          <Specimen label="StatGrid / StatBlock">
            <StatGrid>
              <StatBlock value={12} label="Wins" accent="#3671c6" size="lg" />
              <StatBlock value={31} label="Podiums" size="lg" />
              <StatBlock value="214.5" label="Points" sublabel="P2 in championship" size="lg" />
              <StatBlock value={null} label="Fastest laps" sublabel="Not provided by source" size="lg" />
            </StatGrid>
          </Specimen>
          <Specimen label="Table — sticky header · team bar column · numeric cells · highlighted row">
            <div className="mb-3 flex items-center gap-2">
              <FixtureBadge />
              <span className="type-meta">Fictional sample result for layout demonstration</span>
            </div>
            <Table caption="Sample race classification" captionHidden stickyHeader maxHeight="20rem">
              <TableHead>
                <Tr>
                  <Th bar />
                  <Th align="center">Pos</Th>
                  <Th>Driver</Th>
                  <Th className="hidden md:table-cell">Team</Th>
                  <Th numeric sort="ascending">
                    Grid
                  </Th>
                  <Th align="center">+/−</Th>
                  <Th numeric>Laps</Th>
                  <Th numeric>Time / Gap</Th>
                  <Th align="center">Tyre</Th>
                  <Th numeric>Pts</Th>
                </Tr>
              </TableHead>
              <TableBody>
                {sampleResults.map((r) => (
                  <Tr key={r.code} interactive highlight={r.pos === 1}>
                    <TeamBarCell color={r.color} />
                    <Td position>{r.pos}</Td>
                    <Td>
                      <span className="font-medium">{r.driver}</span>{" "}
                      <span className="font-mono text-xs text-ink-3">{r.code}</span>
                    </Td>
                    <Td muted className="hidden md:table-cell">
                      {r.team}
                    </Td>
                    <Td numeric>{r.grid}</Td>
                    <Td align="center">
                      <PositionDelta delta={r.grid - r.pos} />
                    </Td>
                    <Td numeric>{r.laps}</Td>
                    <Td numeric>{r.time || r.gap}</Td>
                    <Td align="center">
                      <TyreBadge compound={r.tyre} size="sm" ageLaps={r.tyreAge} />
                    </Td>
                    <Td numeric className="text-ink-1">
                      {r.pts}
                    </Td>
                  </Tr>
                ))}
              </TableBody>
            </Table>
          </Specimen>
          <Specimen label="Countdown (client)">
            <CountdownDemo />
          </Specimen>
        </div>
      </Section>

      {/* ------------------------------------------------ media */}
      <Section id="media" eyebrow="Primitives" title="Imagery">
        <div className="grid gap-6 md:grid-cols-2">
          <ImageWithScrim src={null} alt="" ratio="16/9" scrim="bottom" credit="Photo: Sample Agency">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <ChampionshipBadge code="F1" />
                <span className="type-eyebrow text-ink-2">Feature</span>
              </div>
              <h3 className="type-h1 max-w-lg text-ink-1">Scrim bottom: headline over imagery</h3>
            </div>
          </ImageWithScrim>
          <ImageWithScrim src={null} alt="" ratio="16/9" scrim="left">
            <p className="type-h3 max-w-xs text-ink-1">Scrim left: hero copy on the left third</p>
          </ImageWithScrim>
        </div>
        <p className="type-meta mt-3">Missing src renders the hatched placeholder — never a stock or invented image.</p>
      </Section>

      {/* ------------------------------------------------ filters */}
      <Section id="filters" eyebrow="Interactive" title="Filters & selection">
        <FilterDemo />
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <Field id="sg-email" label="Email" hint="We never share it.">
            <Input id="sg-email" type="email" placeholder="you@example.com" aria-describedby="sg-email-desc" />
          </Field>
          <Field id="sg-err" label="Display name" error="Name is required.">
            <Input id="sg-err" aria-invalid aria-describedby="sg-err-desc" />
          </Field>
          <Field id="sg-dis" label="Disabled">
            <Input id="sg-dis" disabled value="Locked" readOnly />
          </Field>
        </div>
      </Section>

      {/* ------------------------------------------------ tabs */}
      <Section id="navigation" eyebrow="Interactive" title="Tabs & tooltips">
        <TabsDemo />
        <div className="mt-10">
          <p className="type-eyebrow mb-3">Tooltip — hover or focus; Esc dismisses</p>
          <TooltipDemo />
        </div>
      </Section>

      {/* ------------------------------------------------ overlays */}
      <Section id="overlays" eyebrow="Interactive" title="Dialog & sheet">
        <OverlayDemo />
      </Section>

      {/* ------------------------------------------------ states */}
      <Section id="states" eyebrow="Patterns" title="Loading, empty, error, unavailable">
        <div className="grid gap-6 md:grid-cols-2">
          <Specimen label="Skeleton (news card)">
            <div className="sticker flex flex-col gap-3 p-4">
              <Skeleton className="aspect-video w-full" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-2/3" />
            </div>
          </Specimen>
          <Specimen label="EmptyState">
            <EmptyState
              title="No articles match these filters"
              description="Try matching ANY driver instead of ALL, or remove a race filter."
              action={<Button size="sm">Clear filters</Button>}
            />
          </Specimen>
          <Specimen label="ErrorState">
            <ErrorState description="The news service didn't respond. We'll retry automatically." action={<Button size="sm">Retry</Button>} />
          </Specimen>
          <Specimen label="UnavailableState">
            <UnavailableState
              what="F2 standings"
              reason="No licensed F2 data feed is configured. We never show estimated or invented standings."
              lastUpdated="—"
            />
          </Specimen>
        </div>
        <SectionHeader className="mt-12" eyebrow="SectionHeader" title="Latest news" action={<Button variant="link">All news →</Button>} />
      </Section>
    </div>
  );
}
