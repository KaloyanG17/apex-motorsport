import "server-only";
import Parser from "rss-parser";
import type { ChampionshipCode } from "@/contracts/common";
import { ProviderError, type NewsProvider, type RawArticle } from "@/contracts/providers";
import { fetchWithRetry } from "@/server/http";
import { cleanUrl, decodeEntities, makeExcerpt, stripHtml, upgradeImageUrl } from "../lib/text";

/** RawArticle + whether the feed omitted a date (formula1.com does) so ingestion never overwrites a real date. */
export interface RssArticle extends RawArticle {
  publishedAtEstimated: boolean;
}

type MediaNode = { $?: { url?: string; medium?: string; type?: string; width?: string } };
type FeedItem = Parser.Item & {
  mediaContent?: MediaNode[];
  mediaThumbnail?: MediaNode[];
  contentEncoded?: string;
  dcCreator?: string;
  summary?: string;
  author?: string;
  id?: string;
  itunesImage?: { $?: { href?: string } };
  enclosure?: { url?: string; type?: string };
};

const parser: Parser<Record<string, unknown>, FeedItem> = new Parser({
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["content:encoded", "contentEncoded"],
      ["dc:creator", "dcCreator"],
      ["itunes:image", "itunesImage"],
      ["summary", "summary"],
    ],
  },
});

const IMG_EXT = /\.(jpe?g|png|webp|gif|avif)(\?|$)/i;

export function extractImage(item: FeedItem): string | null {
  const enc = item.enclosure;
  if (enc?.url && ((enc.type ?? "").startsWith("image/") || IMG_EXT.test(enc.url))) return upgradeImageUrl(enc.url);
  const media = (item.mediaContent ?? []).find(
    (m) => m.$?.url && (m.$.medium === "image" || (m.$.type ?? "").startsWith("image/") || IMG_EXT.test(m.$.url)),
  );
  if (media?.$?.url) return upgradeImageUrl(media.$.url);
  const thumbs = (item.mediaThumbnail ?? []).filter((m) => m.$?.url);
  if (thumbs.length) {
    thumbs.sort((a, b) => Number(b.$?.width ?? 0) - Number(a.$?.width ?? 0));
    return upgradeImageUrl(thumbs[0].$!.url!);
  }
  if (item.itunesImage?.$?.href) return upgradeImageUrl(item.itunesImage.$.href);
  for (const html of [item.content, item.contentEncoded, item.summary]) {
    const m = html?.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (m) return upgradeImageUrl(decodeEntities(m[1]));
  }
  return null;
}

function parseDate(item: FeedItem): Date | null {
  for (const v of [item.isoDate, item.pubDate]) {
    if (!v) continue;
    const d = new Date(v.trim());
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function tagsOf(item: FeedItem): string[] {
  return ((item.categories ?? []) as unknown[])
    .map((c) => (typeof c === "string" ? c : ((c as { _?: string } | null)?._ ?? "")))
    .map((s) => decodeEntities(s).trim())
    .filter((s) => s.length > 0 && s.length <= 80);
}

/** Normalise one parsed feed item. Exported for tests/CLI; never stores full text. */
export function normaliseItem(item: FeedItem, now: Date = new Date()): RssArticle | null {
  const link = item.link?.trim();
  const title = item.title ? stripHtml(item.title) : "";
  if (!link || !/^https?:\/\//i.test(link) || title.length < 3) return null;
  // Prefer the short description / summary; content:encoded (full body) only as a last resort, capped.
  const excerpt = makeExcerpt(item.summary || item.content || item.contentSnippet || item.contentEncoded || null);
  let publishedAt = parseDate(item);
  const estimated = !publishedAt;
  if (!publishedAt || publishedAt.getTime() > now.getTime() + 3600_000) publishedAt = now;
  const author = (item.dcCreator || item.creator || item.author || "").toString().trim() || null;
  return {
    externalId: (item.guid || item.id || link).toString().trim().slice(0, 500),
    url: cleanUrl(link),
    title: title.slice(0, 300),
    excerpt: excerpt && excerpt.toLowerCase() !== title.toLowerCase() ? excerpt : null,
    imageUrl: extractImage(item),
    author: author ? author.slice(0, 120) : null,
    publishedAt,
    publishedAtEstimated: estimated,
    rawTags: tagsOf(item),
  };
}

export interface RssSourceConfig {
  slug: string;
  name: string;
  feedUrl: string;
  championshipHint: ChampionshipCode | null;
  licenceNote: string;
}

export class RssNewsProvider implements NewsProvider {
  readonly id: string;
  readonly displayName: string;
  readonly capabilities;
  readonly licenceNote: string;

  constructor(private readonly cfg: RssSourceConfig) {
    this.id = `rss:${cfg.slug}`;
    this.displayName = cfg.name;
    this.licenceNote = cfg.licenceNote;
    this.capabilities = { championships: cfg.championshipHint ? [cfg.championshipHint] : (["F1", "F2", "F3"] as ChampionshipCode[]), news: true };
  }

  async fetchLatest(signal?: AbortSignal): Promise<RssArticle[]> {
    const host = new URL(this.cfg.feedUrl).hostname;
    // Throttle per host (several feeds share motorsport.com / autosport.com): ≥1.5s between requests.
    const res = await fetchWithRetry(this.cfg.feedUrl, {
      provider: `rss-host:${host}`,
      timeoutMs: 20_000,
      retries: 2,
      minIntervalMs: 1500,
      signal,
      headers: { Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5" },
    });
    const xml = await res.text();
    let feed: Parser.Output<FeedItem>;
    try {
      feed = await parser.parseString(xml);
    } catch (e) {
      throw new ProviderError(this.id, `invalid feed XML: ${e instanceof Error ? e.message : String(e)}`, undefined, false);
    }
    const now = new Date();
    return feed.items
      .map((it) => normaliseItem(it, now))
      .filter((a): a is RssArticle => a !== null)
      .map((a) => ({ ...a, championshipHint: this.cfg.championshipHint }));
  }
}
