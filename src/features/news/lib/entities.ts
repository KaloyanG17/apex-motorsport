/**
 * Entity association for news articles (pure, deterministic, unit-tested).
 *
 * Pipeline:
 *  1. buildDictionary(catalog) — alias dictionary from DB drivers/teams/meetings(+circuits):
 *     full names, surnames, curated nicknames ("Checo"), team short names ("Red Bull"),
 *     meeting names ("Las Vegas GP"), circuit names ("Yas Marina") and location-only aliases ("Monaco").
 *  2. associateArticle(dict, ctx) — longest-match token scan over title / excerpt / publisher tags,
 *     then disambiguation:
 *       • full names are accepted (lower confidence when outside the championship context);
 *       • surname / nickname / brand matches need a motorsport context signal and must be capitalised;
 *       • AMBIGUOUS surnames/brands (Russell, Norris, Sainz, Hamilton, Mercedes, Ferrari, Williams, Alpine …)
 *         need a racing term in the text or co-occurrence of another resolved entity — else dropped;
 *       • a different person with the same surname ("Jos Verstappen", "Lawrence Stroll", "Carlos Sainz Sr")
 *         blocks surname-only matches unless the driver's own first name appears;
 *       • drivers/teams matched by surname/brand must fit the article's championship context
 *         (source hint ∪ named series) and be active within ±1 season — an F2 feed's "Verstappen" is dropped;
 *       • location-only meeting aliases ("Las Vegas", "Monaco") need a race-weekend word within 6 tokens
 *         and never match Formula E "E-Prix"; aliases mapping to two events in one season are skipped.
 *     Title mentions ⇒ isPrimary + higher confidence; excerpt-only ⇒ lower confidence.
 */
import type { ChampionshipCode } from "@/contracts/common";
import { detectChampionships } from "./classify";
import { fold } from "./text";

// ── Catalog (loaded from DB by sync/associate.ts) ─────────────────────

export interface SeasonRef {
  year: number;
  championship: ChampionshipCode;
}

export interface DriverEntity {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  seasons: SeasonRef[];
  /** team ids for recent seasons (co-occurrence boost) */
  teamIds: string[];
}

export interface TeamEntity {
  id: string;
  slug: string;
  name: string;
  fullName?: string | null;
  entryNames?: string[];
  seasons: SeasonRef[];
}

export interface MeetingEntity {
  id: string;
  slug: string;
  name: string;
  country?: string | null;
  circuitName?: string | null;
  circuitLocality?: string | null;
  championship: ChampionshipCode;
  seasonYear: number;
  startDate: Date;
}

export interface EntityCatalog {
  drivers: DriverEntity[];
  teams: TeamEntity[];
  meetings: MeetingEntity[];
}

// ── Curated knowledge ─────────────────────────────────────────────────

/** Surnames that commonly refer to someone/something else (relatives, cities, everyday words). */
export const AMBIGUOUS_SURNAMES = new Set([
  "hamilton", "russell", "norris", "sainz", "verstappen", "schumacher", "stroll", "hill", "rosberg", "piquet",
  "fittipaldi", "villeneuve", "magnussen", "doohan", "button", "palmer", "prost", "senna", "perez", "alonso",
  "lawson", "leclerc", "herta", "brown", "jordan", "martin", "marti", "miyata", "max", "wolff", "marques",
  "browning", "dunne",
]);

/** Driver nicknames / alternate forms keyed by folded "first last". */
const DRIVER_NICKNAMES: Record<string, string[]> = {
  "sergio perez": ["checo", "checo perez"],
  "andrea kimi antonelli": ["kimi antonelli"],
  "kimi antonelli": ["andrea kimi antonelli"],
  "carlos sainz": ["carlos sainz jr", "sainz jr"],
  "nico hulkenberg": ["hulk", "hulkenberg"],
  "guanyu zhou": ["zhou guanyu"],
  "zhou guanyu": ["guanyu zhou"],
  "oliver bearman": ["ollie bearman"],
  "alexander albon": ["alex albon"],
  "alex albon": ["alexander albon"],
  "lewis hamilton": ["sir lewis", "sir lewis hamilton"],
  "pepe marti": ["josep maria marti"],
};

/** Nicknames that are distinctive on their own (no surname needed). */
const DISTINCTIVE_NICKNAMES = new Set(["checo"]);

interface TeamAliasRule {
  match: RegExp;
  exclude?: RegExp;
  full?: string[];
  brand?: string[];
  /** brand words that are ordinary words/brands elsewhere */
  ambiguousBrand?: boolean;
  /** exact-case acronyms, e.g. ART, DAMS */
  caseSensitive?: string[];
}

const TEAM_ALIAS_RULES: TeamAliasRule[] = [
  { match: /red bull/, exclude: /racing bulls|visa|toro rosso|alphatauri|\brb f1\b/, full: ["red bull racing", "oracle red bull racing"], brand: ["red bull"], ambiguousBrand: true },
  { match: /racing bulls|visa cash app|\brb\b|alphatauri/, full: ["racing bulls", "visa cash app rb", "visa cash app racing bulls"], brand: ["vcarb"], caseSensitive: ["RB"] },
  { match: /mercedes/, full: ["mercedes-amg petronas", "mercedes amg"], brand: ["mercedes", "silver arrows"], ambiguousBrand: true },
  { match: /ferrari/, full: ["scuderia ferrari"], brand: ["ferrari"], ambiguousBrand: true },
  { match: /mclaren/, full: ["mclaren f1 team"], brand: ["mclaren"], ambiguousBrand: true },
  { match: /aston martin/, full: ["aston martin aramco"], brand: ["aston martin"], ambiguousBrand: true },
  { match: /alpine/, full: ["bwt alpine", "alpine f1 team"], brand: ["alpine"], ambiguousBrand: true },
  { match: /williams/, full: ["williams racing", "atlassian williams"], brand: ["williams"], ambiguousBrand: true },
  { match: /haas/, full: ["haas f1 team", "moneygram haas"], brand: ["haas"], ambiguousBrand: true },
  { match: /sauber|stake/, exclude: /audi/, full: ["kick sauber", "stake f1 team"], brand: ["sauber"] },
  { match: /audi/, full: ["audi f1", "audi f1 team", "audi revolut f1 team"], brand: ["audi"], ambiguousBrand: true },
  { match: /cadillac/, full: ["cadillac f1", "cadillac f1 team"], brand: ["cadillac"], ambiguousBrand: true },
  { match: /prema/, full: ["prema racing"], brand: ["prema"] },
  { match: /\bart\b|art grand prix/, full: ["art grand prix"], caseSensitive: ["ART"] },
  { match: /hitech/, full: ["hitech gp", "hitech tgr", "hitech pulse-eight"], brand: ["hitech"] },
  { match: /campos/, full: ["campos racing"], brand: ["campos"] },
  { match: /\bmp motorsport\b|\bmp\b/, full: ["mp motorsport"] },
  { match: /dams/, full: ["dams lucas oil"], caseSensitive: ["DAMS"] },
  { match: /trident/, full: ["trident motorsport"], brand: ["trident"], ambiguousBrand: true },
  { match: /van amersfoort/, full: ["van amersfoort racing"], brand: ["van amersfoort"] },
  { match: /rodin/, full: ["rodin motorsport", "rodin carlin"], brand: ["rodin"], ambiguousBrand: true },
  { match: /invicta|virtuosi/, full: ["invicta racing", "invicta virtuosi"], brand: ["invicta"] },
  { match: /\baix\b/, full: ["aix racing"], caseSensitive: ["AIX"] },
  { match: /jenzer/, full: ["jenzer motorsport"], brand: ["jenzer"] },
];

/** Circuit nicknames keyed by a fragment of the folded circuit name. */
const CIRCUIT_EXTRAS: [RegExp, string[]][] = [
  [/jose carlos pace|interlagos/, ["interlagos"]],
  [/circuit of the americas/, ["cota"]],
  [/spa.?francorchamps/, ["spa-francorchamps"]],
  [/hermanos rodriguez/, ["hermanos rodriguez"]],
  [/gilles.?villeneuve/, ["gilles villeneuve circuit"]],
  [/enzo e dino ferrari|imola/, ["imola"]],
  [/monza/, ["monza"]],
  [/madring|ifema/, ["madring"]],
];

const NATIONALITY_ADJECTIVES = new Set([
  "british", "belgian", "italian", "spanish", "japanese", "dutch", "austrian", "hungarian", "canadian", "mexican",
  "brazilian", "australian", "chinese", "saudi arabian", "french", "german", "portuguese", "turkish", "russian",
  "american", "united states", "emilian", "styrian", "tuscan", "eifel", "sakhir", "70th anniversary", "european",
  "pacific", "swiss", "malaysian", "korean", "indian", "argentine", "south african", "swedish",
]);

const COMMON_FIRST_NAMES = new Set(
  (
    "jos lawrence michael ralf mick david nelson jacques gilles damon graham emerson christian pietro enzo nico keke " +
    "jan kevin bryan colton carlos lewis anthony nicolas alain bruno ayrton jenson jolyon mark kurt jack john james " +
    "tom thomas george max oliver alex alexander charles arthur sebastian fernando daniel lando oscar esteban pierre " +
    "lance valtteri kimi andrea liam isack gabriel franco yuki jack frederik zane toto susie zak christian helmut " +
    "james jamie paul peter richard robert martin luca marco antonio fred frederic laurent andreas otmar mattia"
  ).split(" "),
);

const SR_PATTERN = /^(sr|snr|senior)$/;

const RACING_TERMS =
  /(?:^|[^a-z0-9])(f1|f2|f3|formula|grand prix|gp|race|races|racing|raced|qualifying|quali|pole|podium|laps?|pit|pitstop|drivers?|team principal|championship|title|season|grid|circuit|track|practice|sprint|paddock|constructors?|team ?mates?|standings|points|testing|tyres?|fia|motorsport|overtak\w*|cockpit|car|cars|stewards|chequered|teammate|feature race|rookie|seat)(?=$|[^a-z0-9])/;

const RACE_WEEKEND_WORDS = new Set([
  "race", "races", "gp", "grand", "prix", "qualifying", "quali", "practice", "fp1", "fp2", "fp3", "sprint", "weekend",
  "round", "pole", "podium", "win", "wins", "won", "victory", "lap", "laps", "circuit", "track", "street", "grid",
  "crash", "penalty", "finish", "finished", "start", "f1", "f2", "f3", "feature", "event", "venue", "night", "layout",
]);

// ── Dictionary ────────────────────────────────────────────────────────

type AliasStrength = "full" | "partial" | "location";

interface Alias {
  tokens: string[];
  kind: "driver" | "team" | "meetingGroup";
  /** driver/team id, or meeting group key */
  ref: string;
  strength: AliasStrength;
  ambiguous: boolean;
  /** require the original-case token to equal this (acronyms like "ART") */
  exactCase?: string;
}

export interface Dictionary {
  byFirstToken: Map<string, Alias[]>;
  drivers: Map<string, DriverEntity>;
  teams: Map<string, TeamEntity>;
  meetingGroups: Map<string, MeetingEntity[]>;
  /** folded first names of every known driver (competing-person detection) */
  knownFirstNames: Set<string>;
  /** surname → number of drivers sharing it */
  surnameCounts: Map<string, number>;
}

/** Tokenise preserving original case alongside folded tokens. */
export function tokenizeWithCase(text: string): { folded: string[]; original: string[] } {
  const folded: string[] = [];
  const original: string[] = [];
  const re = /[\p{L}\p{N}]+/gu;
  const src = text.replace(/['’]s\b/g, "");
  for (const m of src.matchAll(re)) {
    const f = fold(m[0]).replace(/[^a-z0-9]/g, "");
    if (!f) continue;
    folded.push(f);
    original.push(m[0]);
  }
  return { folded, original };
}

const aliasTokens = (s: string) => tokenizeWithCase(s).folded;

function addAlias(dict: Dictionary, alias: Alias) {
  if (alias.tokens.length === 0) return;
  const list = dict.byFirstToken.get(alias.tokens[0]) ?? [];
  const key = `${alias.kind}:${alias.ref}:${alias.tokens.join(" ")}`;
  if (list.some((a) => `${a.kind}:${a.ref}:${a.tokens.join(" ")}` === key)) return;
  list.push(alias);
  list.sort((a, b) => b.tokens.length - a.tokens.length);
  dict.byFirstToken.set(alias.tokens[0], list);
}

function stripCircuitWords(name: string): string {
  return fold(name)
    .replace(/\b(autodromo|autodrome|circuit|circuito|internacional|international|nazionale|street|grand prix|gp|park|raceway|de|di|del|the|of)\b/g, (m) =>
      m === "park" || m === "of" || m === "the" ? m : " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function meetingLocation(name: string): string {
  return fold(name)
    .replace(/\b(fia )?(formula (1|2|3|one|two|three)|f1|f2|f3)\b/g, " ")
    .replace(/\b(grand prix|gp|round \d+|feature race|sprint race|race|weekend)\b/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildDictionary(catalog: EntityCatalog): Dictionary {
  const dict: Dictionary = {
    byFirstToken: new Map(),
    drivers: new Map(catalog.drivers.map((d) => [d.id, d])),
    teams: new Map(catalog.teams.map((t) => [t.id, t])),
    meetingGroups: new Map(),
    knownFirstNames: new Set(),
    surnameCounts: new Map(),
  };

  for (const d of catalog.drivers) {
    const last = fold(d.lastName).trim();
    dict.surnameCounts.set(last, (dict.surnameCounts.get(last) ?? 0) + 1);
    for (const fn of aliasTokens(d.firstName)) dict.knownFirstNames.add(fn);
  }

  // Drivers
  for (const d of catalog.drivers) {
    const first = aliasTokens(d.firstName);
    const last = aliasTokens(d.lastName);
    if (last.length === 0) continue;
    const fullKey = [...first, ...last].join(" ");
    addAlias(dict, { tokens: [...first, ...last], kind: "driver", ref: d.id, strength: "full", ambiguous: false });
    // Multi-word first names: each given name + surname ("Andrea Kimi Antonelli" → "Kimi Antonelli").
    if (first.length > 1) {
      for (const f of first) addAlias(dict, { tokens: [f, ...last], kind: "driver", ref: d.id, strength: "full", ambiguous: false });
    }
    const lastKey = last.join(" ");
    const shared = (dict.surnameCounts.get(fold(d.lastName).trim()) ?? 0) > 1;
    addAlias(dict, {
      tokens: last,
      kind: "driver",
      ref: d.id,
      strength: "partial",
      ambiguous: shared || AMBIGUOUS_SURNAMES.has(lastKey),
    });
    for (const nick of DRIVER_NICKNAMES[fullKey] ?? []) {
      const t = aliasTokens(nick);
      const isFull = t.length > 1 && !DISTINCTIVE_NICKNAMES.has(nick);
      addAlias(dict, {
        tokens: t,
        kind: "driver",
        ref: d.id,
        strength: isFull ? "full" : "partial",
        ambiguous: !isFull && !DISTINCTIVE_NICKNAMES.has(nick) && t.length === 1 && AMBIGUOUS_SURNAMES.has(t[0]),
      });
    }
  }

  // Teams
  for (const t of catalog.teams) {
    const hay = fold(`${t.slug.replace(/-/g, " ")} ${t.name} ${t.fullName ?? ""} ${(t.entryNames ?? []).join(" ")}`);
    const names = new Set([t.name, t.fullName ?? "", ...(t.entryNames ?? [])].filter(Boolean));
    let ambiguousBrand = false;
    for (const rule of TEAM_ALIAS_RULES) {
      if (!rule.match.test(hay) || (rule.exclude && rule.exclude.test(hay))) continue;
      ambiguousBrand ||= !!rule.ambiguousBrand;
      for (const f of rule.full ?? []) addAlias(dict, { tokens: aliasTokens(f), kind: "team", ref: t.id, strength: "full", ambiguous: false });
      for (const b of rule.brand ?? [])
        addAlias(dict, { tokens: aliasTokens(b), kind: "team", ref: t.id, strength: "partial", ambiguous: !!rule.ambiguousBrand });
      for (const cs of rule.caseSensitive ?? [])
        addAlias(dict, { tokens: aliasTokens(cs), kind: "team", ref: t.id, strength: "partial", ambiguous: true, exactCase: cs });
    }
    for (const n of names) {
      const toks = aliasTokens(n);
      if (toks.length === 0) continue;
      // Multi-word official names are distinctive; single brand words follow the brand rules.
      const single = toks.length === 1;
      addAlias(dict, {
        tokens: toks,
        kind: "team",
        ref: t.id,
        strength: single ? "partial" : "full",
        ambiguous: single ? ambiguousBrand || toks[0].length <= 3 : false,
      });
      // "Red Bull Racing" → "Red Bull", "Campos Racing" → "Campos", "Haas F1 Team" → "Haas"
      const stripped = toks.slice();
      while (stripped.length > 1 && ["team", "f1", "racing", "motorsport", "formula", "one", "1"].includes(stripped[stripped.length - 1])) stripped.pop();
      if (stripped.length < toks.length && stripped.join(" ").length >= 4) {
        addAlias(dict, {
          tokens: stripped,
          kind: "team",
          ref: t.id,
          strength: stripped.length > 1 && !ambiguousBrand ? "full" : "partial",
          ambiguous: stripped.length === 1 ? ambiguousBrand : ambiguousBrand,
        });
      }
    }
  }

  // Meetings → groups keyed by alias text; resolution picks the right season/championship later.
  const addMeetingAlias = (text: string, m: MeetingEntity, strength: AliasStrength, exactCase?: string) => {
    const toks = aliasTokens(text);
    if (toks.length === 0) return;
    const key = `${strength}:${toks.join(" ")}`;
    const group = dict.meetingGroups.get(key) ?? [];
    if (!group.some((g) => g.id === m.id)) group.push(m);
    dict.meetingGroups.set(key, group);
    addAlias(dict, { tokens: toks, kind: "meetingGroup", ref: key, strength, ambiguous: strength !== "full", exactCase });
  };
  for (const m of catalog.meetings) {
    const name = m.name.trim();
    const loc = meetingLocation(name);
    const hasEventWord = fold(name).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim() !== loc;
    if (hasEventWord) {
      addMeetingAlias(name, m, "full");
      if (/grand prix/i.test(name)) addMeetingAlias(name.replace(/grand prix/i, "GP"), m, "full");
    }
    if (loc && !NATIONALITY_ADJECTIVES.has(loc)) {
      addMeetingAlias(`${loc} grand prix`, m, "full");
      addMeetingAlias(`${loc} gp`, m, "full");
      addMeetingAlias(loc, m, "location");
    }
    if (m.circuitLocality) {
      const locality = fold(m.circuitLocality).replace(/[^a-z0-9 ]/g, " ").trim();
      if (locality === "spa") addMeetingAlias("Spa", m, "location", "Spa");
      else if (locality && locality.length > 3) addMeetingAlias(locality, m, "location");
    }
    if (m.country && fold(m.country).length > 3 && !/^(usa|uk|united states|united kingdom|great britain)$/.test(fold(m.country))) {
      addMeetingAlias(m.country, m, "location");
    }
    if (m.circuitName) {
      const c = stripCircuitWords(m.circuitName);
      if (c && c.length > 3 && c !== loc) addMeetingAlias(c, m, "partial");
      for (const [re, extras] of CIRCUIT_EXTRAS) if (re.test(fold(m.circuitName))) for (const e of extras) addMeetingAlias(e, m, "partial");
    }
  }

  return dict;
}

// ── Association ───────────────────────────────────────────────────────

export interface ArticleContext {
  title: string;
  excerpt: string | null;
  rawTags?: string[];
  publishedAt: Date;
  championshipHint: ChampionshipCode | null;
}

export type AssocMethod = "AUTO_ENTITY" | "SOURCE_METADATA";

export interface EntityAssociation {
  id: string;
  confidence: number;
  isPrimary: boolean;
  method: AssocMethod;
}

export interface ChampionshipAssociation {
  code: ChampionshipCode;
  confidence: number;
  method: AssocMethod;
}

export interface AssociationResult {
  seasonYear: number;
  drivers: EntityAssociation[];
  teams: EntityAssociation[];
  meetings: EntityAssociation[];
  championships: ChampionshipAssociation[];
  /** debug trail: why things were dropped (used in tests/CLI) */
  dropped: string[];
}

type Segment = "title" | "excerpt" | "tags";

interface Mention {
  alias: Alias;
  segment: Segment;
  segId: number;
  index: number;
  folded: string[];
  original: string[];
}

interface SegmentTokens {
  folded: string[];
  original: string[];
}

function scanSegment(dict: Dictionary, seg: SegmentTokens, segment: Segment, segId: number): Mention[] {
  const { folded, original } = seg;
  const out: Mention[] = [];
  let i = 0;
  while (i < folded.length) {
    const cands = dict.byFirstToken.get(folded[i]);
    let bestLen = 0;
    let best: Alias[] = [];
    for (const a of cands ?? []) {
      const n = a.tokens.length;
      if (n < bestLen) break; // sorted by length desc
      if (i + n > folded.length) continue;
      let okSeq = true;
      for (let k = 1; k < n; k++) if (folded[i + k] !== a.tokens[k]) okSeq = false;
      if (!okSeq) continue;
      if (a.exactCase && original[i] !== a.exactCase) continue;
      if (n > bestLen) {
        bestLen = n;
        best = [a];
      } else best.push(a);
    }
    if (bestLen > 0) {
      for (const a of best) out.push({ alias: a, segment, segId, index: i, folded, original });
      i += bestLen;
    } else i++;
  }
  return out;
}

const isCapitalised = (s: string) => /^\p{Lu}/u.test(s);

function seasonChamps(seasons: SeasonRef[], year: number): Set<ChampionshipCode> {
  const exact = seasons.filter((s) => s.year === year);
  const near = exact.length ? exact : seasons.filter((s) => Math.abs(s.year - year) <= 1);
  return new Set(near.map((s) => s.championship));
}

function activeNear(seasons: SeasonRef[], year: number): boolean {
  return seasons.length === 0 || seasons.some((s) => Math.abs(s.year - year) <= 1);
}

function compatible(entityChamps: Set<ChampionshipCode>, ctx: Set<ChampionshipCode>): boolean {
  if (ctx.size === 0 || entityChamps.size === 0) return true;
  for (const c of entityChamps) if (ctx.has(c)) return true;
  return false;
}

/** Another person with this surname is named in the text ("Jos Verstappen", "Sainz Sr"). */
function competingPersonPresent(m: Mention, driver: DriverEntity, dict: Dictionary, allSegments: SegmentTokens[]): boolean {
  const ownFirst = new Set(aliasTokens(driver.firstName));
  for (const n of DRIVER_NICKNAMES[[...aliasTokens(driver.firstName), ...aliasTokens(driver.lastName)].join(" ")] ?? [])
    for (const t of aliasTokens(n)) ownFirst.add(t);
  const surname = m.alias.tokens;
  const scan = (folded: string[], original: string[]) => {
    for (let i = 0; i < folded.length; i++) {
      if (folded[i] !== surname[0]) continue;
      if (!surname.every((t, k) => folded[i + k] === t)) continue;
      const prev = i > 0 ? folded[i - 1] : null;
      const prevOrig = i > 0 ? original[i - 1] : "";
      if (prev && isCapitalised(prevOrig) && !ownFirst.has(prev) && (COMMON_FIRST_NAMES.has(prev) || dict.knownFirstNames.has(prev))) return true;
      const next = folded[i + surname.length];
      if (next && SR_PATTERN.test(next)) return true;
    }
    return false;
  };
  return allSegments.some((seg) => scan(seg.folded, seg.original));
}

function nearRaceWord(m: Mention, window = 6): boolean {
  const { folded, index } = m;
  const after = folded[index + m.alias.tokens.length];
  const after2 = folded[index + m.alias.tokens.length + 1];
  if ((after === "e" && after2 === "prix") || after === "eprix") return false; // Formula E
  const lo = Math.max(0, index - window);
  const hi = Math.min(folded.length, index + m.alias.tokens.length + window);
  for (let k = lo; k < hi; k++) if (RACE_WEEKEND_WORDS.has(folded[k])) return true;
  return false;
}

const BASE_CONFIDENCE: Record<Segment, Record<AliasStrength, number>> = {
  title: { full: 0.95, partial: 0.85, location: 0.8 },
  excerpt: { full: 0.75, partial: 0.6, location: 0.55 },
  tags: { full: 0.9, partial: 0.8, location: 0.7 },
};

interface Acc {
  confidence: number;
  mentions: number;
  isPrimary: boolean;
  fromText: boolean;
}

function bump(map: Map<string, Acc>, id: string, conf: number, segment: Segment) {
  const prev = map.get(id);
  if (!prev) {
    map.set(id, { confidence: conf, mentions: 1, isPrimary: segment === "title", fromText: segment !== "tags" });
    return;
  }
  prev.confidence = Math.max(prev.confidence, conf);
  prev.mentions++;
  prev.isPrimary ||= segment === "title";
  prev.fromText ||= segment !== "tags";
}

export function associateArticle(dict: Dictionary, ctx: ArticleContext): AssociationResult {
  const year = ctx.publishedAt.getUTCFullYear();
  const dropped: string[] = [];
  const tags = (ctx.rawTags ?? []).filter((t) => t.length <= 80);
  const segments: SegmentTokens[] = [ctx.title, ctx.excerpt ?? "", ...tags].map(tokenizeWithCase);
  const mentions = segments.flatMap((seg, i) => scanSegment(dict, seg, i === 0 ? "title" : i === 1 ? "excerpt" : "tags", i));

  const fullText = fold(`${ctx.title} \n ${ctx.excerpt ?? ""}`);
  const racingTerm = RACING_TERMS.test(fullText);

  // Championship context: source hint ∪ series named in title / excerpt / tags.
  const titleChamps = detectChampionships(ctx.title);
  const bodyChamps = detectChampionships(ctx.excerpt ?? "");
  const tagChamps = detectChampionships(tags.join(" · "));
  const ctxChamps = new Set<ChampionshipCode>([
    ...(ctx.championshipHint ? [ctx.championshipHint] : []),
    ...titleChamps,
    ...bodyChamps,
    ...tagChamps,
  ]);
  const champPriority: ChampionshipCode[] = [
    ...new Set<ChampionshipCode>([...(ctx.championshipHint ? [ctx.championshipHint] : []), ...titleChamps, ...bodyChamps, ...tagChamps]),
  ];
  const motorsportContext = racingTerm || ctx.championshipHint !== null || ctxChamps.size > 0;

  const drivers = new Map<string, Acc>();
  const teams = new Map<string, Acc>();
  const meetings = new Map<string, Acc>();

  const resolvedCount = () => drivers.size + teams.size + meetings.size;

  // Pass 1: full (distinctive) names.
  // Pass 2: non-ambiguous partials (need motorsport context).
  // Pass 3: ambiguous partials / locations (need racing term or another resolved entity).
  const passes: ((m: Mention) => boolean)[] = [
    (m) => m.alias.strength === "full",
    (m) => m.alias.strength === "partial" && !m.alias.ambiguous,
    (m) => m.alias.ambiguous || m.alias.strength === "location",
  ];

  for (const inPass of passes) {
    // Group mentions at the same position (shared surnames → several driver candidates).
    const byPos = new Map<string, Mention[]>();
    for (const m of mentions) {
      if (!inPass(m)) continue;
      const key = `${m.segId}:${m.index}`;
      const list = byPos.get(key) ?? [];
      list.push(m);
      byPos.set(key, list);
    }
    const before = resolvedCount();
    for (const group of byPos.values()) {
      const first = group[0];
      const { alias, segment } = first;
      const strength = alias.strength;
      const surfaceText = first.original.slice(first.index, first.index + alias.tokens.length).join(" ");
      const base = BASE_CONFIDENCE[segment][strength];

      if (strength !== "full" && !alias.exactCase && !isCapitalised(first.original[first.index])) {
        dropped.push(`lowercase:${surfaceText}`);
        continue;
      }
      if (strength !== "full") {
        const needsStrong = alias.ambiguous || strength === "location";
        const otherEntities = before > 0 || resolvedCount() > 0;
        if (!motorsportContext && segment !== "tags") {
          dropped.push(`no-context:${surfaceText}`);
          continue;
        }
        if (needsStrong && segment !== "tags" && !(racingTerm || otherEntities)) {
          dropped.push(`ambiguous-no-signal:${surfaceText}`);
          continue;
        }
      }

      if (alias.kind === "driver") {
        const nextTok = first.folded[first.index + alias.tokens.length];
        if (nextTok && SR_PATTERN.test(nextTok)) {
          dropped.push(`senior:${surfaceText}`);
          continue;
        }
        let cands = group.map((g) => dict.drivers.get(g.alias.ref)).filter((d): d is DriverEntity => !!d);
        if (strength !== "full") {
          cands = cands.filter((d) => activeNear(d.seasons, year) && compatible(seasonChamps(d.seasons, year), ctxChamps));
          cands = cands.filter((d) => !competingPersonPresent(first, d, dict, segments));
          if (cands.length > 1) {
            // Prefer a candidate already resolved by full name elsewhere in the article.
            const known = cands.filter((d) => drivers.has(d.id));
            cands = known.length === 1 ? known : cands;
          }
          if (cands.length !== 1) {
            dropped.push(`driver-unresolved:${surfaceText}(${cands.length})`);
            continue;
          }
        }
        for (const d of cands.slice(0, 1)) {
          let conf = base - (alias.ambiguous ? 0.1 : 0);
          if (strength === "full" && !compatible(seasonChamps(d.seasons, year), ctxChamps)) conf *= 0.85;
          bump(drivers, d.id, conf, segment);
        }
      } else if (alias.kind === "team") {
        const team = dict.teams.get(alias.ref);
        if (!team) continue;
        if (strength !== "full" && !compatible(seasonChamps(team.seasons, year), ctxChamps)) {
          dropped.push(`team-out-of-context:${surfaceText}`);
          continue;
        }
        let conf = base - (alias.ambiguous ? 0.1 : 0);
        if (strength === "full" && !compatible(seasonChamps(team.seasons, year), ctxChamps)) conf *= 0.85;
        bump(teams, team.id, conf, segment);
      } else {
        const groupMeetings = dict.meetingGroups.get(alias.ref) ?? [];
        if (strength === "location" && segment !== "tags" && !nearRaceWord(first)) {
          dropped.push(`location-no-race-word:${surfaceText}`);
          continue;
        }
        const pick = pickMeeting(groupMeetings, champPriority, ctx.publishedAt, strength !== "full");
        if (!pick) {
          dropped.push(`meeting-unresolved:${surfaceText}`);
          continue;
        }
        bump(meetings, pick.id, base - (strength === "location" ? 0.05 : 0), segment);
      }
    }
  }

  // Co-occurrence boost: driver + their team in the same article.
  for (const [id, acc] of drivers) {
    const d = dict.drivers.get(id);
    if (d && d.teamIds.some((t) => teams.has(t))) acc.confidence += 0.05;
  }

  const finalize = (map: Map<string, Acc>): EntityAssociation[] =>
    [...map.entries()]
      .map(([id, a]) => ({
        id,
        confidence: round2(Math.min(0.99, a.confidence + Math.min(0.1, (a.mentions - 1) * 0.05))),
        isPrimary: a.isPrimary,
        method: (a.fromText ? "AUTO_ENTITY" : "SOURCE_METADATA") as AssocMethod,
      }))
      .sort((a, b) => b.confidence - a.confidence);

  const driverAssoc = finalize(drivers);
  const teamAssoc = finalize(teams);
  const meetingAssoc = finalize(meetings);

  // Championships: hint (1.0) > title (0.9) > tags (0.85) > excerpt (0.7) > entity-inferred (≤0.8).
  const champs = new Map<ChampionshipCode, ChampionshipAssociation>();
  const put = (code: ChampionshipCode, confidence: number, method: AssocMethod) => {
    const prev = champs.get(code);
    if (!prev || prev.confidence < confidence) champs.set(code, { code, confidence: round2(confidence), method });
  };
  if (ctx.championshipHint) put(ctx.championshipHint, 1, "SOURCE_METADATA");
  for (const c of titleChamps) put(c, 0.9, "AUTO_ENTITY");
  for (const c of tagChamps) put(c, 0.85, "SOURCE_METADATA");
  for (const c of bodyChamps) put(c, 0.7, "AUTO_ENTITY");
  const inferFrom = (assoc: EntityAssociation[], seasonsOf: (id: string) => SeasonRef[]) => {
    for (const a of assoc) {
      const cs = seasonChamps(seasonsOf(a.id), year);
      if (cs.size !== 1) continue; // only unambiguous inference
      for (const c of cs) put(c, Math.min(0.8, a.confidence * 0.85), "AUTO_ENTITY");
    }
  };
  inferFrom(driverAssoc, (id) => dict.drivers.get(id)?.seasons ?? []);
  inferFrom(teamAssoc, (id) => dict.teams.get(id)?.seasons ?? []);
  for (const a of meetingAssoc) {
    const m = [...dict.meetingGroups.values()].flat().find((x) => x.id === a.id);
    if (m) put(m.championship, Math.min(0.85, a.confidence), "AUTO_ENTITY");
  }

  return {
    seasonYear: year,
    drivers: driverAssoc,
    teams: teamAssoc,
    meetings: meetingAssoc,
    championships: [...champs.values()].sort((a, b) => b.confidence - a.confidence),
    dropped,
  };
}

const MEETING_WINDOW_MS = 200 * 86400 * 1000;

function pickMeeting(
  group: MeetingEntity[],
  champPriority: ChampionshipCode[],
  publishedAt: Date,
  rejectAmbiguousSeason: boolean,
): MeetingEntity | null {
  const order: ChampionshipCode[] = champPriority.length ? champPriority : ["F1"];
  for (const champ of order) {
    const inChamp = group.filter((m) => m.championship === champ);
    if (inChamp.length === 0) continue;
    const scored = inChamp
      .map((m) => ({ m, d: Math.abs(m.startDate.getTime() - publishedAt.getTime()) }))
      .filter((x) => x.d <= MEETING_WINDOW_MS)
      .sort((a, b) => a.d - b.d);
    if (scored.length === 0) continue;
    const best = scored[0].m;
    if (rejectAmbiguousSeason) {
      // "Spain" / "Italy" / "USA" → two different events in one season: refuse to guess.
      const sameSeason = inChamp.filter((m) => m.seasonYear === best.seasonYear && fold(m.name) !== fold(best.name));
      if (sameSeason.length > 0) return null;
    }
    return best;
  }
  return null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Relevance gate for mixed-series feeds: explicit series named OR a distinctive entity found. */
export function isSingleSeaterRelevant(result: AssociationResult, ctx: ArticleContext): boolean {
  if (ctx.championshipHint) return true;
  return result.championships.some((c) => c.confidence >= 0.7);
}
