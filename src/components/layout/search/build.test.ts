import { describe, expect, it } from "vitest";
import type { ArticleCard } from "@/contracts/news";
import { articleToHit, entityToHit, groupHits, matchChampionships, normalizeQuery } from "./build";

describe("search build", () => {
  it("matches championships statically", () => {
    expect(matchChampionships("formula 2").map((h) => h.championship)).toEqual(["F2"]);
    expect(matchChampionships("F3")[0]?.href).toBe("/championships?c=F3");
    expect(matchChampionships("form").length).toBe(3);
    expect(matchChampionships("x")).toEqual([]);
  });

  it("maps entities to in-app hrefs", () => {
    expect(entityToHit({ kind: "driver", id: "1", slug: "max-verstappen", label: "Max Verstappen", championship: "F1" })?.href).toBe(
      "/drivers/max-verstappen",
    );
    expect(entityToHit({ kind: "meeting", id: "2", slug: "f1-2025-monaco", label: "Monaco GP" })?.group).toBe("races");
    expect(entityToHit({ kind: "article", id: "3", slug: "x", label: "x" })).toBeNull();
  });

  it("maps articles to external links", () => {
    const a = {
      id: "a1",
      title: "Title",
      url: "https://example.com/a",
      imageUrl: null,
      publisher: { slug: "pub", name: "Publisher", homepage: "https://example.com" },
      publishedAt: "2025-01-01T00:00:00Z",
      championships: ["F2"],
    } as unknown as ArticleCard;
    const hit = articleToHit(a);
    expect(hit).toMatchObject({ external: true, href: "https://example.com/a", championship: "F2", group: "news" });
  });

  it("groups in canonical order, caps and dedupes", () => {
    const mk = (group: "drivers" | "news" | "teams", id: string) =>
      ({ id, group, label: id, sublabel: null, href: "/", external: false, championship: null, color: null, imageUrl: null, date: null }) as const;
    const groups = groupHits([mk("news", "n1"), mk("drivers", "d1"), mk("drivers", "d1"), mk("drivers", "d2"), mk("teams", "t1")], 1);
    expect(groups.map((g) => g.key)).toEqual(["drivers", "teams", "news"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["d1"]);
  });

  it("normalises queries", () => {
    expect(normalizeQuery("  max   verstappen ")).toBe("max verstappen");
  });
});
