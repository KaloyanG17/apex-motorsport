/**
 * Publisher RSS/Atom feeds — each VERIFIED live on 2026-12-15 (HTTP 200, valid RSS/Atom, parsed by rss-parser).
 * Rejected during verification: autosport.com/rss/f2/news (empty), autosport.com/rss/f3/news (404),
 * motorsport.com/rss/f2|f3/news (legacy GP2-era archives), the-race.com/formula-1/feed (404),
 * fiaformula2.com/rss & fiaformula3.com/rss (404), grandprix.com/rss.xml (malformed XML), pitpass (404).
 *
 * `championshipHint` only for single-series feeds. Mixed feeds (hint null) go through the single-seater
 * relevance gate during ingestion. Plain data — no server-only imports (used by prisma/seed.ts).
 */
export type SourceKindCode = "RSS" | "API" | "OFFICIAL" | "MANUAL";

export interface NewsSourceDef {
  slug: string;
  name: string;
  homepage: string;
  feedUrl: string;
  kind: SourceKindCode;
  championshipHint: "F1" | "F2" | "F3" | null;
  /** governing body / rights holder feeds get OFFICIAL classification fallbacks */
  official?: "GOVERNING_BODY" | "RIGHTS_HOLDER";
}

export const NEWS_LICENCE_NOTE =
  "Headline, feed-provided excerpt and image displayed with attribution and link to original; full text not reproduced";

export const NEWS_SOURCES: NewsSourceDef[] = [
  { slug: "formula1-com", name: "Formula 1", homepage: "https://www.formula1.com", feedUrl: "https://www.formula1.com/en/latest/all.xml", kind: "OFFICIAL", championshipHint: "F1", official: "RIGHTS_HOLDER" },
  { slug: "fia", name: "FIA", homepage: "https://www.fia.com", feedUrl: "https://www.fia.com/rss/press-release", kind: "OFFICIAL", championshipHint: null, official: "GOVERNING_BODY" },
  { slug: "autosport-f1", name: "Autosport", homepage: "https://www.autosport.com/f1/", feedUrl: "https://www.autosport.com/rss/f1/news/", kind: "RSS", championshipHint: "F1" },
  { slug: "autosport-f3", name: "Autosport", homepage: "https://www.autosport.com/fia-f3/", feedUrl: "https://www.autosport.com/rss/fia-f3/news/", kind: "RSS", championshipHint: "F3" },
  { slug: "motorsport-com-f1", name: "Motorsport.com", homepage: "https://www.motorsport.com/f1/", feedUrl: "https://www.motorsport.com/rss/f1/news/", kind: "RSS", championshipHint: "F1" },
  { slug: "motorsport-com-f2", name: "Motorsport.com", homepage: "https://www.motorsport.com/fia-f2/", feedUrl: "https://www.motorsport.com/rss/fia-f2/news/", kind: "RSS", championshipHint: "F2" },
  { slug: "motorsport-com-f3", name: "Motorsport.com", homepage: "https://www.motorsport.com/fia-f3/", feedUrl: "https://www.motorsport.com/rss/fia-f3/news/", kind: "RSS", championshipHint: "F3" },
  { slug: "the-race-f1", name: "The Race", homepage: "https://www.the-race.com/formula-1/", feedUrl: "https://www.the-race.com/category/formula-1/feed/", kind: "RSS", championshipHint: "F1" },
  { slug: "racefans", name: "RaceFans", homepage: "https://www.racefans.net", feedUrl: "https://www.racefans.net/feed/", kind: "RSS", championshipHint: null },
  { slug: "planetf1", name: "PlanetF1", homepage: "https://www.planetf1.com", feedUrl: "https://www.planetf1.com/rss", kind: "RSS", championshipHint: "F1" },
  { slug: "crash-net-f1", name: "Crash.net", homepage: "https://www.crash.net/f1", feedUrl: "https://www.crash.net/rss/f1", kind: "RSS", championshipHint: "F1" },
  { slug: "racingnews365", name: "RacingNews365", homepage: "https://racingnews365.com", feedUrl: "https://www.racingnews365.com/feed/news.xml", kind: "RSS", championshipHint: null },
  { slug: "bbc-sport-f1", name: "BBC Sport", homepage: "https://www.bbc.co.uk/sport/formula1", feedUrl: "https://feeds.bbci.co.uk/sport/formula1/rss.xml", kind: "RSS", championshipHint: "F1" },
  { slug: "gpfans", name: "GPFans", homepage: "https://www.gpfans.com/en/", feedUrl: "https://www.gpfans.com/en/rss.xml", kind: "RSS", championshipHint: "F1" },
  { slug: "formula-scout", name: "Formula Scout", homepage: "https://formulascout.com", feedUrl: "https://www.formulascout.com/feed/", kind: "RSS", championshipHint: null },
];

export const SOURCE_BY_SLUG = new Map(NEWS_SOURCES.map((s) => [s.slug, s]));
