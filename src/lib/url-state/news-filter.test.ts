import { describe, expect, it } from "vitest";
import { NewsFilterSchema } from "@/contracts/news";
import {
  isDefaultNewsFilter,
  newsFilterHref,
  newsFilterToQuery,
  normalizeNewsFilter,
  parseNewsFilter,
  serializeNewsFilter,
} from "./news-filter";

const defaults = NewsFilterSchema.parse({});

describe("serializeNewsFilter", () => {
  it("omits every default", () => {
    expect(serializeNewsFilter({}).toString()).toBe("");
    expect(serializeNewsFilter(defaults).toString()).toBe("");
    expect(isDefaultNewsFilter(defaults)).toBe(true);
    expect(newsFilterToQuery({ driverMode: "ANY", sort: "recent", minRelevance: 0, q: "  " })).toBe("");
  });

  it("comma-joins arrays and writes championships as `c`", () => {
    const qs = newsFilterToQuery({ championships: ["F2", "F1"], drivers: ["max-verstappen", "george-russell"] });
    expect(qs).toBe("?c=F1,F2&drivers=george-russell,max-verstappen");
  });

  it("produces identical URLs for equivalent filters (stable ordering, dedupe)", () => {
    const a = serializeNewsFilter({
      teams: ["mclaren", "ferrari"],
      drivers: ["lando-norris", "lando-norris"],
      categories: ["TECHNICAL", "ANALYSIS"],
      sort: "relevant",
      championships: ["F3", "F1"],
    });
    const b = serializeNewsFilter({
      sort: "relevant",
      categories: ["ANALYSIS", "TECHNICAL"],
      championships: ["F1", "F3"],
      drivers: ["lando-norris"],
      teams: ["ferrari", "mclaren"],
    });
    expect(a.toString()).toBe(b.toString());
    expect([...a.keys()]).toEqual(["c", "drivers", "teams", "categories", "sort"]);
  });

  it("emits non-default modes, dates, relevance and q", () => {
    const p = serializeNewsFilter({
      drivers: ["oscar-piastri"],
      driverMode: "ALL",
      from: "2025-03-01T00:00:00.000Z",
      minRelevance: 0.5,
      q: "  sprint   format ",
    });
    expect(p.get("driverMode")).toBe("ALL");
    expect(p.get("from")).toBe("2025-03-01T00:00:00.000Z");
    expect(p.get("minRelevance")).toBe("0.5");
    expect(p.get("q")).toBe("sprint format");
  });

  it("builds hrefs", () => {
    expect(newsFilterHref("/news", { teams: ["williams"] })).toBe("/news?teams=williams");
    expect(newsFilterHref("/news", {})).toBe("/news");
  });
});

describe("parseNewsFilter", () => {
  it("returns defaults for empty / missing input", () => {
    expect(parseNewsFilter(null)).toEqual(defaults);
    expect(parseNewsFilter(new URLSearchParams())).toEqual(defaults);
    expect(parseNewsFilter({})).toEqual(defaults);
  });

  it("drops invalid values individually", () => {
    const f = parseNewsFilter(
      new URLSearchParams(
        "c=F1,F9,f3&categories=TECHNICAL,NOPE&drivers=max-verstappen,Bad Slug!,,&driverMode=SOMETIMES" +
          "&minRelevance=7&sort=random&from=yesterday&to=2025-13-45&sessionTypes=RACE,LUNCH",
      ),
    );
    expect(f.championships).toEqual(["F1", "F3"]);
    expect(f.categories).toEqual(["TECHNICAL"]);
    expect(f.drivers).toEqual(["max-verstappen"]);
    expect(f.driverMode).toBe("ANY");
    expect(f.minRelevance).toBe(0);
    expect(f.sort).toBe("recent");
    expect(f.from).toBeUndefined();
    expect(f.to).toBeUndefined();
    expect(f.sessionTypes).toEqual(["RACE"]);
    expect(() => NewsFilterSchema.parse(f)).not.toThrow();
  });

  it("merges repeated keys and accepts the long `championships` key", () => {
    const f = parseNewsFilter(new URLSearchParams("drivers=a-driver&drivers=b-driver,a-driver&championships=F2"));
    expect(f.drivers).toEqual(["a-driver", "b-driver"]);
    expect(f.championships).toEqual(["F2"]);
  });

  it("accepts Next.js searchParams records (string | string[])", () => {
    const f = parseNewsFilter({ c: ["F2", "F1"], teams: "mclaren", q: undefined, sort: "relevant" });
    expect(f.championships).toEqual(["F1", "F2"]);
    expect(f.teams).toEqual(["mclaren"]);
    expect(f.sort).toBe("relevant");
  });

  it("expands date-only from/to to the UTC day bounds", () => {
    const f = parseNewsFilter(new URLSearchParams("from=2025-05-01&to=2025-05-31"));
    expect(f.from).toBe("2025-05-01T00:00:00.000Z");
    expect(f.to).toBe("2025-05-31T23:59:59.999Z");
  });

  it("truncates overly long q", () => {
    const f = parseNewsFilter(new URLSearchParams({ q: "x".repeat(500) }));
    expect(f.q?.length).toBe(200);
  });
});

describe("round-trip", () => {
  const cases: Parameters<typeof serializeNewsFilter>[0][] = [
    {},
    { championships: ["F1"] },
    {
      championships: ["F1", "F2", "F3"],
      drivers: ["max-verstappen", "george-russell"],
      driverMode: "ALL",
      teams: ["red-bull"],
      teamMode: "ALL",
      meetings: ["f1-2025-las-vegas"],
      meetingMode: "ALL",
      excludeDrivers: ["lewis-hamilton"],
      excludeTeams: ["haas"],
      excludeCategories: ["BUSINESS"],
      categories: ["RACE_REPORT", "QUALIFYING"],
      publishers: ["autosport", "the-race"],
      sessionTypes: ["QUALIFYING", "RACE"],
      from: "2025-01-01T00:00:00.000Z",
      to: "2025-12-31T23:59:59.999Z",
      minRelevance: 0.35,
      q: "floor upgrade",
      sort: "relevant",
    },
  ];

  it.each(cases)("parse(serialize(f)) is the normalised filter (%#)", (input) => {
    const normalised = normalizeNewsFilter(input);
    expect(parseNewsFilter(serializeNewsFilter(input))).toEqual(normalised);
    // and via the pretty string form
    expect(parseNewsFilter(new URLSearchParams(newsFilterToQuery(input)))).toEqual(normalised);
  });

  it("serialize(parse(url)) is idempotent", () => {
    const url = "sort=relevant&drivers=b-driver,a-driver&c=F2,F1&q=hello%2C%20world";
    const once = serializeNewsFilter(parseNewsFilter(new URLSearchParams(url))).toString();
    const twice = serializeNewsFilter(parseNewsFilter(new URLSearchParams(once))).toString();
    expect(once).toBe(twice);
    expect(parseNewsFilter(new URLSearchParams(once)).q).toBe("hello, world");
  });
});
