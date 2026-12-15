/**
 * Pure text helpers for news ingestion: HTML stripping, entity decoding, excerpt capping,
 * URL canonicalisation and title signatures for cross-source de-duplication.
 * No server-only imports — safe for unit tests and (where useful) client code.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  eacute: "é",
  egrave: "è",
  aacute: "á",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  uuml: "ü",
  ouml: "ö",
  auml: "ä",
  ntilde: "ñ",
  ccedil: "ç",
  szlig: "ß",
  euro: "€",
  pound: "£",
  copy: "©",
  reg: "®",
  trade: "™",
  bull: "•",
  middot: "·",
};

/** Decode HTML entities (named subset + all numeric forms). Runs twice to undo double-encoding (&amp;#8217;). */
export function decodeEntities(input: string): string {
  let s = input;
  for (let pass = 0; pass < 2; pass++) {
    const before = s;
    s = s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, body: string) => {
      if (body[0] === "#") {
        const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return m;
        try {
          return String.fromCodePoint(code);
        } catch {
          return m;
        }
      }
      const named = NAMED_ENTITIES[body.toLowerCase()];
      return named ?? m;
    });
    if (s === before) break;
  }
  return s;
}

/** Remove tags, scripts/styles and collapse whitespace. Block-level tags become spaces. */
export function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/<(script|style|iframe|figure|figcaption)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6])>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** Feed boilerplate appended by WordPress & co. ("The post X appeared first on Y.", "Continue reading…"). */
const BOILERPLATE = [
  /\bThe post .{0,300}? appeared first on .{0,120}?\.?$/i,
  /\b(Continue reading|Read more|Read the full story|Click here)\b.*$/i,
  /^(FIA news|Photo: [^.]{0,60}?)\s+/i,
];

/**
 * Build a permitted excerpt: strip HTML, decode entities, drop boilerplate, cap at `max` chars on a word boundary.
 * Never pass full article bodies in here expecting them to be stored — callers prefer the feed `description`.
 */
export function makeExcerpt(raw: string | null | undefined, max = 300): string | null {
  if (!raw) return null;
  let s = stripHtml(raw);
  for (const re of BOILERPLATE) s = s.replace(re, "").trim();
  if (!s) return null;
  return truncateAtWord(s, max);
}

export function truncateAtWord(s: string, max: number): string {
  if (s.length <= max) return s;
  const slice = s.slice(0, max - 1);
  const cut = slice.lastIndexOf(" ");
  const base = (cut > max * 0.6 ? slice.slice(0, cut) : slice).replace(/[\s,;:.\-–—…]+$/, "");
  return `${base}…`;
}

/** Strip diacritics + lowercase. "Pérez" → "perez", "Hülkenberg" → "hulkenberg". */
export function fold(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .replace(/ø/gi, "o")
    .replace(/ł/gi, "l")
    .toLowerCase();
}

// ── URL canonicalisation ──────────────────────────────────────────────

const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "ocid",
  "cmpid",
  "cmp",
  "ito",
  "ns_mchannel",
  "ns_source",
  "ns_campaign",
  "ns_linkname",
  "ns_fee",
  "at_medium",
  "at_campaign",
  "at_custom1",
  "at_custom2",
  "at_custom3",
  "at_custom4",
  "rss",
  "ref",
  "ref_src",
  "src",
  "source",
  "_ga",
  "_gl",
  "amp",
  "outputtype",
  "output",
  "share",
  "s_cid",
  "spm",
  "xtor",
  "guccounter",
]);

function isTrackingParam(key: string): boolean {
  const k = key.toLowerCase();
  return k.startsWith("utm_") || k.startsWith("at_") || TRACKING_PARAMS.has(k);
}

/** Remove tracking params + fragment, keep everything else. Used for the stored (link-out) URL. */
export function cleanUrl(input: string): string {
  try {
    const u = new URL(input.trim());
    for (const k of [...u.searchParams.keys()]) if (isTrackingParam(k)) u.searchParams.delete(k);
    u.hash = "";
    return u.toString();
  } catch {
    return input.trim();
  }
}

/**
 * Canonical form for de-duplication (never shown to users):
 * https, lowercase host without www./amp./m., no tracking params, no fragment, AMP path segments removed,
 * remaining query params sorted, no trailing slash.
 */
export function canonicaliseUrl(input: string): string {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return input.trim().toLowerCase().replace(/\/+$/, "");
  }
  u.protocol = "https:";
  u.hostname = u.hostname.toLowerCase().replace(/^(www\d?|amp|m)\./, "");
  u.port = "";
  u.hash = "";
  const kept = [...u.searchParams.entries()].filter(([k]) => !isTrackingParam(k)).sort(([a], [b]) => a.localeCompare(b));
  u.search = "";
  for (const [k, v] of kept) u.searchParams.append(k, v);
  let path = u.pathname
    .replace(/\/amp(\/|$)/gi, "/")
    .replace(/\.amp(\.html?)?$/i, "$1")
    .replace(/\/index\.html?$/i, "/")
    .replace(/\/{2,}/g, "/")
    .replace(/\/+$/, "");
  if (!path) path = "";
  const query = u.searchParams.toString();
  return `https://${u.hostname}${path}${query ? `?${query}` : ""}`;
}

/** WordPress-style thumbnails ("-120x120.jpg") → full-size original; BBC 240px → 976px. */
export function upgradeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let s = url.trim();
  if (!/^https?:\/\//i.test(s)) return null;
  s = s.replace(/^http:\/\//i, "https://");
  s = s.replace(/-\d{2,4}x\d{2,4}(?=\.(jpe?g|png|webp|gif)(\?|$))/i, "");
  s = s.replace(/(ichef\.bbci\.co\.uk\/(?:ace\/standard|news))\/\d+\//i, "$1/976/");
  return s;
}

// ── Title signatures / similarity ─────────────────────────────────────

const STOPWORDS = new Set(
  (
    "a an the and or but of to in on at for with by from as is are was were be been being it its this that these those " +
    "his her their our your my he she they we you i after before over under into onto than then so not no yes up out " +
    "about why how what who when where which will would can could should may might must has have had do does did " +
    "s just more most very also new says say said"
  ).split(" "),
);

/** Lowercased, diacritic-free word tokens (keeps digits). */
export function tokenize(s: string): string[] {
  return fold(decodeEntities(s))
    .replace(/['’`]s\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean);
}

/** Token SET without stopwords — basis for near-duplicate detection. */
export function titleTokenSet(title: string): Set<string> {
  return new Set(tokenize(title).filter((t) => !STOPWORDS.has(t) && (t.length > 1 || /\d/.test(t))));
}

/** Stable publisher-agnostic signature of a title (sorted unique content tokens). */
export function titleSignature(title: string): string {
  return [...titleTokenSet(title)].sort().join(" ");
}

export function jaccard<T>(a: Set<T>, b: Set<T>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

export const NEAR_DUPLICATE_WINDOW_MS = 36 * 3600 * 1000;
export const TITLE_JACCARD_THRESHOLD = 0.8;
/** Syndicated copies (e.g. Motorsport.com ↔ Autosport) often re-title but keep the same standfirst. */
export const EXCERPT_JACCARD_THRESHOLD = 0.85;
export const EXCERPT_MIN_TOKENS = 12;

export interface DedupeCandidate {
  titleTokens: Set<string>;
  excerptTokens: Set<string> | null;
  publishedAt: Date;
}

/**
 * Near-duplicate rule: published within 36h AND (title token-set Jaccard ≥ 0.8
 * OR (standfirst Jaccard ≥ 0.85 with ≥ 12 tokens AND title Jaccard ≥ 0.2)).
 */
export function isNearDuplicate(a: DedupeCandidate, b: DedupeCandidate): boolean {
  if (Math.abs(a.publishedAt.getTime() - b.publishedAt.getTime()) > NEAR_DUPLICATE_WINDOW_MS) return false;
  const t = jaccard(a.titleTokens, b.titleTokens);
  if (t >= TITLE_JACCARD_THRESHOLD) return true;
  if (
    t >= 0.2 &&
    a.excerptTokens &&
    b.excerptTokens &&
    a.excerptTokens.size >= EXCERPT_MIN_TOKENS &&
    b.excerptTokens.size >= EXCERPT_MIN_TOKENS
  ) {
    return jaccard(a.excerptTokens, b.excerptTokens) >= EXCERPT_JACCARD_THRESHOLD;
  }
  return false;
}
