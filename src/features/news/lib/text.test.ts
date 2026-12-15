import { describe, expect, it } from "vitest";
import {
  canonicaliseUrl,
  cleanUrl,
  decodeEntities,
  isNearDuplicate,
  makeExcerpt,
  titleSignature,
  titleTokenSet,
  upgradeImageUrl,
} from "./text";
import { classifyCategory, detectBreaking, detectChampionships } from "./classify";

describe("text", () => {
  it("decodes named, numeric and double-encoded entities", () => {
    expect(decodeEntities("next year&#8217;s &amp; &quot;F3&quot; &amp;#8220;x&amp;#8221;")).toBe("next year’s & \"F3\" “x”");
  });

  it("builds excerpts: strips HTML, drops WordPress boilerplate, caps at 300 on a word boundary", () => {
    const html = `<p>Following his cameo, Alex Powell will return to Prema&#8230;</p>\n<p>The post <a href="x">Alex Powell returns</a> appeared first on Formula Scout.</p>`;
    expect(makeExcerpt(html)).toBe("Following his cameo, Alex Powell will return to Prema…");
    const long = "word ".repeat(200);
    const ex = makeExcerpt(long)!;
    expect(ex.length).toBeLessThanOrEqual(300);
    expect(ex.endsWith("…")).toBe(true);
    expect(ex).not.toMatch(/wor…$/);
    expect(makeExcerpt("<img src='x'>")).toBeNull();
  });

  it("canonicalises URLs: tracking params, www, AMP, trailing slash, fragment", () => {
    const a = canonicaliseUrl(
      "http://www.motorsport.com/f1/news/foo/10882818/?utm_source=RSS&utm_medium=referral#comments",
    );
    const b = canonicaliseUrl("https://motorsport.com/f1/news/foo/10882818/amp/");
    expect(a).toBe("https://motorsport.com/f1/news/foo/10882818");
    expect(b).toBe(a);
    expect(canonicaliseUrl("https://www.bbc.co.uk/sport/formula1/articles/c6l?at_medium=RSS&at_campaign=rss")).toBe(
      "https://bbc.co.uk/sport/formula1/articles/c6l",
    );
    expect(canonicaliseUrl("https://x.com/a?b=2&a=1&fbclid=z")).toBe("https://x.com/a?a=1&b=2");
    expect(cleanUrl("https://x.com/a/?utm_source=rss&id=3#top")).toBe("https://x.com/a/?id=3");
  });

  it("upgrades WordPress thumbnails and BBC small images", () => {
    expect(upgradeImageUrl("https://cdn.example.com/wp-content/uploads/2026/12/pic-120x120.jpg")).toBe(
      "https://cdn.example.com/wp-content/uploads/2026/12/pic.jpg",
    );
    expect(upgradeImageUrl("https://ichef.bbci.co.uk/ace/standard/240/cpsprodpb/c493/live/x.jpg")).toBe(
      "https://ichef.bbci.co.uk/ace/standard/976/cpsprodpb/c493/live/x.jpg",
    );
    expect(upgradeImageUrl("data:image/png;base64,xx")).toBeNull();
  });

  it("title signatures ignore case, punctuation, stopwords and word order", () => {
    expect(titleSignature("Vasseur resigns as Ferrari team boss!")).toBe(titleSignature("Ferrari team boss Vasseur RESIGNS"));
  });

  it("near-duplicate: title Jaccard ≥ 0.8 within 36h", () => {
    const mk = (t: string, h: number, ex: string | null = null) => ({
      titleTokens: titleTokenSet(t),
      excerptTokens: ex ? titleTokenSet(ex) : null,
      publishedAt: new Date(Date.UTC(2026, 11, 14) + h * 3600e3),
    });
    expect(isNearDuplicate(mk("Vasseur resigns as Ferrari team principal", 0), mk("Vasseur resigns as Ferrari F1 team principal", 3))).toBe(true);
    expect(isNearDuplicate(mk("Vasseur resigns as Ferrari team principal", 0), mk("Vasseur resigns as Ferrari team principal", 40))).toBe(false);
    expect(isNearDuplicate(mk("Vasseur resigns as Ferrari team principal", 0), mk("Who will replace Vasseur at Ferrari?", 1))).toBe(false);
    // Syndicated copy: retitled, same standfirst.
    const ex = "Back in 2018, Kimi Antonelli was an 11-year-old karting driver, but Mercedes team principal Toto Wolff says he already believed";
    expect(
      isNearDuplicate(
        mk("Toto Wolff: 2018 is when I first believed Kimi Antonelli could win an F1 world title", 0, ex),
        mk('When Wolff believed Antonelli would become F1 world champion: "2018"', 0, ex),
      ),
    ).toBe(true);
  });
});

describe("classify", () => {
  it("classifies categories by keyword rules", () => {
    expect(classifyCategory({ title: "Norris takes pole for Abu Dhabi GP as Verstappen struggles in Q3" })).toBe("QUALIFYING");
    expect(classifyCategory({ title: "Verstappen wins Las Vegas Grand Prix" })).toBe("RACE_REPORT");
    expect(classifyCategory({ title: "Audi F1 junior Freddie Slater signs F2 deal for 2027 season" })).toBe("TRANSFER");
    expect(classifyCategory({ title: "Ferrari brings new floor and sidepod upgrade to Monza" })).toBe("TECHNICAL");
    expect(classifyCategory({ title: "Stewards hand Russell five-second penalty" })).toBe("REGULATIONS");
    expect(classifyCategory({ title: "Why Ferrari's engine weakness hid Vasseur's biggest success" })).toBe("ANALYSIS");
    expect(classifyCategory({ title: "Exclusive interview: Bearman on his second season" })).toBe("INTERVIEW");
    expect(classifyCategory({ title: "Cadillac announces new title partner in multi-year sponsorship" })).toBe("BUSINESS");
    expect(classifyCategory({ title: "Paddock notebook from Mexico" })).toBe("OTHER");
  });

  it("treats governing-body and rights-holder feeds as official", () => {
    expect(classifyCategory({ title: "FIA crowns 2026 world champions", officialSource: "GOVERNING_BODY" })).toBe("OFFICIAL");
    expect(
      classifyCategory({ title: "World Motor Sport Council approves new regulations", officialSource: "GOVERNING_BODY" }),
    ).toBe("REGULATIONS");
    expect(classifyCategory({ title: "Paddock notebook", officialSource: "RIGHTS_HOLDER" })).toBe("OFFICIAL");
  });

  it("breaking = cue + recency", () => {
    const now = new Date("2026-12-15T12:00:00Z");
    expect(detectBreaking("Vasseur resigns as Ferrari team principal", new Date("2026-12-15T10:00:00Z"), now)).toBe(true);
    expect(detectBreaking("Vasseur resigns as Ferrari team principal", new Date("2026-12-14T10:00:00Z"), now)).toBe(false);
    expect(detectBreaking("Ranking every livery of 2026", new Date("2026-12-15T11:00:00Z"), now)).toBe(false);
  });

  it("detects championships, treating GP as F1 only when no feeder series is named", () => {
    expect(detectChampionships("Formula 1 news")).toEqual(["F1"]);
    expect(detectChampionships("FIA F2 and F3 engine supplier")).toEqual(["F2", "F3"]);
    expect(detectChampionships("Three FIA F3 race winners set to tackle the Macau GP")).toEqual(["F3"]);
    expect(detectChampionships("Monaco Grand Prix preview")).toEqual(["F1"]);
    expect(detectChampionships("ART Grand Prix signs junior")).toEqual([]);
  });
});
