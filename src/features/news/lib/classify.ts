/**
 * Pure keyword classifiers: article category, breaking flag, championship signals and the
 * single-seater relevance gate used for mixed-series feeds. Deterministic and unit-tested.
 */
import type { ChampionshipCode } from "@/contracts/common";
import type { NewsCategory } from "@/contracts/news";
import { fold } from "./text";

type Rule = { category: NewsCategory; patterns: RegExp[] };

const w = (src: string) => new RegExp(`(?:^|[^a-z0-9])(?:${src})(?=$|[^a-z0-9])`, "i");

/** Ordered by tie-break priority (earlier wins on equal score). */
const RULES: Rule[] = [
  {
    category: "RACE_REPORT",
    patterns: [
      w("race report"),
      w("wins?|won(?!['’]t)|victory|victorious|triumphs?|takes? (?:the )?win|claims? (?:the )?win|clinch(?:es)?"),
      w("podium|feature race|sprint race|race result|results?"),
      w("grand prix (?:report|result)|gp (?:report|result)"),
      w("title decider|crowned|champion(?:ship)? (?:secured|sealed)"),
    ],
  },
  {
    category: "QUALIFYING",
    patterns: [w("qualifying|quali|pole(?: position)?|on pole|takes pole|shootout|q1|q2|q3|starting grid|grid penalty")],
  },
  {
    category: "TRANSFER",
    patterns: [
      w("signs?|signed|signing|contract|extension|extends?|re-?signs?"),
      w("seat|line-?up|driver market|silly season|replaces?|replacement|replaced|successor"),
      w("joins?|joining|move to|moves to|switch(?:es)? to|graduates?|promoted|promotion|axed|dropped|leaves?|exit|departure|departs"),
      w("resigns?|resignation|appointed|appoints|named (?:as )?(?:new )?team principal|team principal|team boss|reserve driver|test driver|academy"),
    ],
  },
  {
    category: "TECHNICAL",
    patterns: [
      w("upgrades?|technical|tech(?:nical)? (?:analysis|focus)|aero(?:dynamic)?s?|floor|sidepods?|diffuser|front wing|rear wing|beam wing"),
      w("power ?units?|engines?|chassis|downforce|drag|porpoising|suspension|brakes?|gearbox|car launch|launch(?:es)?|livery|unveils?"),
      w("tyres?|tires?|pirelli|compounds?|set-?up|wind tunnel|cfd|simulator"),
    ],
  },
  {
    category: "INTERVIEW",
    patterns: [
      w("interview|exclusive|q ?& ?a|in conversation|sits down with|podcast"),
      w("says|reveals|admits|insists|explains|believes|warns|urges|claims|feels|vows|hails|slams|responds"),
    ],
  },
  {
    category: "ANALYSIS",
    patterns: [
      w("analysis|explained|verdict|ratings?|rated|ranking|ranked|winners and losers|head-to-head|talking points|lessons|the key"),
      w("why|how|what we learned|review|top \\d+|data|stats|statistics|predictions?|preview|team-by-team|driver-by-driver"),
    ],
  },
  {
    category: "REGULATIONS",
    patterns: [
      w("regulations?|rules?|rule change|technical directive|sporting code|cost cap|budget cap|world motor sport council|wmsc"),
      w("penalt(?:y|ies)|stewards?|investigation|protest|disqualified|disqualification|appeal|breach|infringement|super licen[cs]e|reprimand"),
    ],
  },
  {
    category: "BUSINESS",
    patterns: [
      w("sponsors?|sponsorship|title partner|partnership|partners with|commercial|revenue|valuation|investment|investors?|stake|takeover|buys?|acquires?|acquisition"),
      w("broadcast(?:ing)?|tv rights|media rights|streaming|tickets?|attendance|liberty media|concorde agreement|franchise"),
    ],
  },
];

/** Cues that a headline is announcing something material right now. */
const BREAKING_CUES = [
  w("breaking"),
  w("confirmed|confirms|official|officially|announces?|announced"),
  w("resigns?|sacked|fired|quits|steps down|leaves|retires?|retirement|axed|replaced"),
  w("signs?|signed"),
  w("hospital|injured|injury|ruled out|withdraws?|dies|died|death|passed away"),
  w("red flag|cancelled|postponed|disqualified|excluded"),
];

export interface ClassifyInput {
  title: string;
  excerpt?: string | null;
  rawTags?: string[];
  /** e.g. "fia-press" | "formula1-com" — official governing body / rights-holder feeds */
  officialSource?: "GOVERNING_BODY" | "RIGHTS_HOLDER" | null;
}

export function scoreCategories(input: ClassifyInput): Map<NewsCategory, number> {
  const title = fold(input.title);
  const body = fold([input.excerpt ?? "", ...(input.rawTags ?? [])].join(" · "));
  const scores = new Map<NewsCategory, number>();
  for (const rule of RULES) {
    let s = 0;
    for (const p of rule.patterns) {
      if (p.test(title)) s += 2;
      if (p.test(body)) s += 1;
    }
    // Interview: a direct quote in the headline is a strong cue.
    if (rule.category === "INTERVIEW" && /["“”‘’']{1}[^"“”]{6,}["“”’']/.test(input.title)) s += 1;
    // Explainer headlines ("Why …", "How …", "What …", "Ranking …") are analysis pieces.
    if (rule.category === "ANALYSIS" && /^(why|how|what|ranking|rating|analysis|explained|verdict)\b/.test(title)) s += 2;
    if (s > 0) scores.set(rule.category, s);
  }
  return scores;
}

export function classifyCategory(input: ClassifyInput): NewsCategory {
  const scores = scoreCategories(input);
  if (input.officialSource === "GOVERNING_BODY") {
    // FIA press releases: regulations if clearly so, otherwise OFFICIAL communication.
    return (scores.get("REGULATIONS") ?? 0) >= 2 ? "REGULATIONS" : "OFFICIAL";
  }
  let best: NewsCategory | null = null;
  let bestScore = 0;
  for (const rule of RULES) {
    const s = scores.get(rule.category) ?? 0;
    // INTERVIEW verbs ("says") are weak: need more than a single excerpt hit.
    const effective = rule.category === "INTERVIEW" && s < 2 ? 0 : s;
    if (effective > bestScore) {
      best = rule.category;
      bestScore = effective;
    }
  }
  if (best) return best;
  return input.officialSource === "RIGHTS_HOLDER" ? "OFFICIAL" : "OTHER";
}

export const BREAKING_MAX_AGE_MS = 6 * 3600 * 1000;

/** Breaking = headline cue AND published within the last 6h at ingestion time. */
export function detectBreaking(title: string, publishedAt: Date, now: Date = new Date()): boolean {
  const age = now.getTime() - publishedAt.getTime();
  if (age > BREAKING_MAX_AGE_MS || age < -3600 * 1000) return false;
  const t = fold(title);
  return BREAKING_CUES.some((re) => re.test(t));
}

const CHAMP_PATTERNS: Record<ChampionshipCode, RegExp[]> = {
  F1: [w("f1|formula 1|formula one|formula1")],
  F2: [w("f2|formula 2|formula two|fia formula 2|fia f2|feature race")],
  F3: [w("f3|formula 3|formula three|fia formula 3|fia f3")],
};

const GP_PATTERN = w("grand prix|grands prix|gp");

/** Championships explicitly named in the text (title weighted higher by caller). */
export function detectChampionships(text: string): ChampionshipCode[] {
  const t = fold(text);
  const out: ChampionshipCode[] = [];
  // "Macau GP" / "Macau Grand Prix" is an F3/FR event — don't count it as an F1 signal.
  if (CHAMP_PATTERNS.F2.some((re) => re.test(t))) out.push("F2");
  if (CHAMP_PATTERNS.F3.some((re) => re.test(t))) out.push("F3");
  // "Grand Prix"/"GP" is only an F1 signal when no feeder series is named, and never for
  // "Macau GP" (F3/FR event) or the F2/F3 team "ART Grand Prix".
  const gpText = t.replace(/macau (grand prix|gp)|art grand prix/g, " ");
  if (CHAMP_PATTERNS.F1.some((re) => re.test(t)) || (out.length === 0 && GP_PATTERN.test(gpText))) out.unshift("F1");
  return out;
}

/**
 * Relevance gate for mixed-series feeds (FIA, Formula Scout, RaceFans …): keep only items
 * with an explicit F1/F2/F3 signal or a known entity mention (checked by the caller).
 */
export function hasSingleSeaterSignal(text: string): boolean {
  return detectChampionships(text).length > 0;
}

/** Map a feed's free-text category labels to a championship hint, e.g. "FIA F2", "Formula 1". */
export function championshipsFromTags(tags: string[]): ChampionshipCode[] {
  return detectChampionships(tags.join(" · "));
}
