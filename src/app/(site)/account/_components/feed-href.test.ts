import { describe, expect, it } from "vitest";
import { NewsFilterSchema } from "@/contracts/news";
import { describeFilter, feedHref } from "./feed-href";

describe("feedHref", () => {
  it("omits defaults and empty arrays", () => {
    expect(feedHref(NewsFilterSchema.parse({}))).toBe("/news");
  });

  it("comma-joins arrays and keeps non-default scalars", () => {
    const f = NewsFilterSchema.parse({
      championships: ["F1", "F2"],
      drivers: ["max-verstappen", "george-russell"],
      driverMode: "ALL",
      meetings: ["f1-2025-las-vegas"],
      minRelevance: 0.5,
      q: "pole lap",
    });
    const url = new URL(feedHref(f), "http://x");
    expect(url.pathname).toBe("/news");
    expect(url.searchParams.get("championships")).toBe("F1,F2");
    expect(url.searchParams.get("drivers")).toBe("max-verstappen,george-russell");
    expect(url.searchParams.get("driverMode")).toBe("ALL");
    expect(url.searchParams.get("meetings")).toBe("f1-2025-las-vegas");
    expect(url.searchParams.get("minRelevance")).toBe("0.5");
    expect(url.searchParams.get("q")).toBe("pole lap");
    expect(url.searchParams.has("teamMode")).toBe(false);
    expect(url.searchParams.has("sort")).toBe(false);
  });

  it("describes filters", () => {
    expect(describeFilter(NewsFilterSchema.parse({}))).toBe("All news");
    expect(describeFilter(NewsFilterSchema.parse({ championships: ["F1"], drivers: ["a", "b"], teams: ["c"] }))).toBe("F1 · 2 drivers · 1 team");
  });
});
