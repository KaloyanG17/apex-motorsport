import { describe, expect, it } from "vitest";
import type { ChampionshipCode } from "@/contracts/common";
import { associateArticle, buildDictionary, isSingleSeaterRelevant, type EntityCatalog } from "./entities";

const f1 = (years: number[] = [2025, 2026]) => years.map((year) => ({ year, championship: "F1" as ChampionshipCode }));
const f2 = (years: number[] = [2026]) => years.map((year) => ({ year, championship: "F2" as ChampionshipCode }));
const f3 = (years: number[] = [2026]) => years.map((year) => ({ year, championship: "F3" as ChampionshipCode }));

const catalog: EntityCatalog = {
  drivers: [
    { id: "ver", slug: "max-verstappen", firstName: "Max", lastName: "Verstappen", seasons: f1(), teamIds: ["rbr"] },
    { id: "rus", slug: "george-russell", firstName: "George", lastName: "Russell", seasons: f1(), teamIds: ["mer"] },
    { id: "ant", slug: "andrea-kimi-antonelli", firstName: "Andrea Kimi", lastName: "Antonelli", seasons: f1(), teamIds: ["mer"] },
    { id: "nor", slug: "lando-norris", firstName: "Lando", lastName: "Norris", seasons: f1(), teamIds: ["mcl"] },
    { id: "sai", slug: "carlos-sainz", firstName: "Carlos", lastName: "Sainz", seasons: f1(), teamIds: ["wil"] },
    { id: "ham", slug: "lewis-hamilton", firstName: "Lewis", lastName: "Hamilton", seasons: f1(), teamIds: ["fer"] },
    { id: "lec", slug: "charles-leclerc", firstName: "Charles", lastName: "Leclerc", seasons: f1(), teamIds: ["fer"] },
    { id: "alec", slug: "arthur-leclerc", firstName: "Arthur", lastName: "Leclerc", seasons: f2(), teamIds: ["pre"] },
    { id: "per", slug: "sergio-perez", firstName: "Sergio", lastName: "Pérez", seasons: f1([2026]), teamIds: ["cad"] },
    { id: "str", slug: "lance-stroll", firstName: "Lance", lastName: "Stroll", seasons: f1(), teamIds: ["ast"] },
    { id: "dun", slug: "alex-dunne", firstName: "Alex", lastName: "Dunne", seasons: f2(), teamIds: ["pre"] },
    { id: "sla", slug: "freddie-slater", firstName: "Freddie", lastName: "Slater", seasons: f3(), teamIds: ["pre"] },
    { id: "hul", slug: "nico-hulkenberg", firstName: "Nico", lastName: "Hülkenberg", seasons: f1(), teamIds: ["aud"] },
    { id: "senna", slug: "ayrton-senna", firstName: "Ayrton", lastName: "Senna", seasons: f1([1988, 1989, 1990]), teamIds: [] },
  ],
  teams: [
    { id: "rbr", slug: "red-bull", name: "Red Bull", fullName: "Oracle Red Bull Racing", seasons: f1() },
    { id: "mer", slug: "mercedes", name: "Mercedes", seasons: f1() },
    { id: "fer", slug: "ferrari", name: "Ferrari", seasons: f1() },
    { id: "mcl", slug: "mclaren", name: "McLaren", seasons: f1() },
    { id: "wil", slug: "williams", name: "Williams", seasons: f1() },
    { id: "ast", slug: "aston-martin", name: "Aston Martin", seasons: f1() },
    { id: "cad", slug: "cadillac", name: "Cadillac F1 Team", seasons: f1([2026]) },
    { id: "aud", slug: "audi", name: "Audi", seasons: f1([2026]) },
    { id: "pre", slug: "prema", name: "Prema Racing", seasons: [...f2(), ...f3()] },
  ],
  meetings: [
    {
      id: "lv26",
      slug: "f1-2026-las-vegas",
      name: "Las Vegas Grand Prix",
      country: "USA",
      circuitName: "Las Vegas Strip Circuit",
      circuitLocality: "Las Vegas",
      championship: "F1",
      seasonYear: 2026,
      startDate: new Date("2026-11-19T00:00:00Z"),
    },
    {
      id: "lv25",
      slug: "f1-2025-las-vegas",
      name: "Las Vegas Grand Prix",
      country: "USA",
      circuitName: "Las Vegas Strip Circuit",
      circuitLocality: "Las Vegas",
      championship: "F1",
      seasonYear: 2025,
      startDate: new Date("2025-11-20T00:00:00Z"),
    },
    {
      id: "mon26",
      slug: "f1-2026-monaco",
      name: "Monaco Grand Prix",
      country: "Monaco",
      circuitName: "Circuit de Monaco",
      circuitLocality: "Monte-Carlo",
      championship: "F1",
      seasonYear: 2026,
      startDate: new Date("2026-06-05T00:00:00Z"),
    },
    {
      id: "f2mon26",
      slug: "f2-2026-monaco",
      name: "Monaco",
      country: "Monaco",
      circuitName: "Circuit de Monaco",
      circuitLocality: "Monte-Carlo",
      championship: "F2",
      seasonYear: 2026,
      startDate: new Date("2026-06-04T00:00:00Z"),
    },
    {
      id: "esp26",
      slug: "f1-2026-spanish",
      name: "Spanish Grand Prix",
      country: "Spain",
      circuitName: "Madring",
      circuitLocality: "Madrid",
      championship: "F1",
      seasonYear: 2026,
      startDate: new Date("2026-09-11T00:00:00Z"),
    },
    {
      id: "bcn26",
      slug: "f1-2026-barcelona",
      name: "Barcelona-Catalunya Grand Prix",
      country: "Spain",
      circuitName: "Circuit de Barcelona-Catalunya",
      circuitLocality: "Montmeló",
      championship: "F1",
      seasonYear: 2026,
      startDate: new Date("2026-06-12T00:00:00Z"),
    },
    {
      id: "abu26",
      slug: "f1-2026-abu-dhabi",
      name: "Abu Dhabi Grand Prix",
      country: "UAE",
      circuitName: "Yas Marina Circuit",
      circuitLocality: "Abu Dhabi",
      championship: "F1",
      seasonYear: 2026,
      startDate: new Date("2026-12-04T00:00:00Z"),
    },
  ],
};

const dict = buildDictionary(catalog);
const D = new Date("2026-12-10T12:00:00Z");

function run(title: string, excerpt: string | null = null, championshipHint: ChampionshipCode | null = null, rawTags: string[] = [], publishedAt = D) {
  return associateArticle(dict, { title, excerpt, rawTags, publishedAt, championshipHint });
}
const ids = (xs: { id: string }[]) => xs.map((x) => x.id).sort();

describe("associateArticle — drivers", () => {
  it("matches a full name in the title as primary with high confidence", () => {
    const r = run("Max Verstappen reflects on difficult 2026 campaign", null, "F1");
    expect(ids(r.drivers)).toEqual(["ver"]);
    expect(r.drivers[0].isPrimary).toBe(true);
    expect(r.drivers[0].confidence).toBeGreaterThanOrEqual(0.9);
  });

  it("accepts a surname with racing context; excerpt-only mentions are lower confidence and not primary", () => {
    const r = run("Antonelli tops final practice", "Russell was second for Mercedes ahead of Norris.", "F1");
    const byId = Object.fromEntries(r.drivers.map((d) => [d.id, d]));
    expect(Object.keys(byId).sort()).toEqual(["ant", "nor", "rus"]);
    expect(byId.ant.isPrimary).toBe(true);
    expect(byId.rus.isPrimary).toBe(false);
    expect(byId.ant.confidence).toBeGreaterThan(byId.nor.confidence);
    expect(ids(r.teams)).toEqual(["mer"]);
  });

  it("drops an F1 driver's surname in an F2-only context (F2 feed's 'Verstappen')", () => {
    const r = run("Verstappen praises Dunne after title win", "The Irishman sealed the crown in Abu Dhabi.", "F2");
    expect(ids(r.drivers)).toEqual(["dun"]);
    expect(r.dropped.some((d) => d.startsWith("driver-unresolved:Verstappen"))).toBe(true);
  });

  it("keeps the F1 driver when the F2 article explicitly names F1", () => {
    const r = run("Verstappen backs Dunne for F1 seat", null, "F2");
    expect(ids(r.drivers)).toEqual(["dun", "ver"]);
  });

  it("does not attach Max when another Verstappen (Jos) is the subject", () => {
    const r = run("Jos Verstappen to contest Ypres rally with Skoda", "Verstappen senior returns to the stages this weekend.", null);
    expect(ids(r.drivers)).toEqual([]);
  });

  it("does not attach Carlos Sainz (F1) to Carlos Sainz Sr", () => {
    const r = run("Carlos Sainz Sr wins Dakar stage as Sainz extends lead", null, null);
    expect(ids(r.drivers)).toEqual([]);
  });

  it("ignores 'Hamilton' as a city with no motorsport context", () => {
    const r = run("Hamilton, Ontario council approves new stadium plan", "The city will fund the project over five years.", null);
    expect(ids(r.drivers)).toEqual([]);
  });

  it("requires a racing term for ambiguous surnames even in a motorsport feed", () => {
    const r = run("Chuck Norris joke goes viral again", "Fans online could not get enough.", "F1");
    expect(ids(r.drivers)).toEqual([]);
  });

  it("ignores lowercase verbs that collide with surnames", () => {
    const r = run("Fans stroll through the paddock before the race", null, "F1");
    expect(ids(r.drivers)).toEqual([]);
  });

  it("resolves nicknames and diacritics (Checo → Pérez, Hulkenberg → Hülkenberg)", () => {
    const r = run("Checo and Hulkenberg trade barbs after the race", null, "F1");
    expect(ids(r.drivers)).toEqual(["hul", "per"]);
  });

  it("disambiguates shared surnames by championship context", () => {
    expect(ids(run("Leclerc on pole in Monaco", null, "F1").drivers)).toEqual(["lec"]);
    expect(ids(run("Leclerc takes feature race win", null, "F2").drivers)).toEqual(["alec"]);
    // Mixed context with both series: surname alone is ambiguous → dropped; full name still matches.
    expect(ids(run("Leclerc brothers compare F1 and F2 seasons", null, null).drivers)).toEqual([]);
    expect(ids(run("Arthur Leclerc and Leclerc compare F1 and F2 seasons", null, null).drivers)).toEqual(["alec"]);
  });

  it("does not match a retired driver's surname, but does match the full name", () => {
    expect(ids(run("Senna-style move at Turn 1 wows fans in the race", null, "F1").drivers)).toEqual([]);
    expect(ids(run("Ayrton Senna's McLaren to be auctioned", null, "F1").drivers)).toEqual(["senna"]);
  });

  it("uses publisher tags as SOURCE_METADATA", () => {
    const r = run("Head-to-head: the second-year driver comes out on top", null, null, ["2026 F1 season", "Andrea Kimi Antonelli"]);
    expect(r.drivers[0]).toMatchObject({ id: "ant", method: "SOURCE_METADATA", isPrimary: false });
  });
});

describe("associateArticle — teams", () => {
  it("does not match car brands outside motorsport context", () => {
    const r = run("Mercedes unveils new electric SUV for European market", "Deliveries begin in spring.", null);
    expect(ids(r.teams)).toEqual([]);
  });

  it("matches brand names with a racing term", () => {
    const r = run("Ferrari brings floor upgrade for the final race", null, "F1");
    expect(ids(r.teams)).toEqual(["fer"]);
  });

  it("matches multi-word team names and short names ('Red Bull')", () => {
    expect(ids(run("Oracle Red Bull Racing confirm reserve driver", null, "F1").teams)).toEqual(["rbr"]);
    expect(ids(run("Red Bull confirm new technical director for 2027 season", null, "F1").teams)).toEqual(["rbr"]);
  });

  it("does not match 'Williams' tennis context without racing terms", () => {
    expect(ids(run("Williams sisters announce new tennis academy", null, null).teams)).toEqual([]);
  });

  it("boosts driver confidence when their team co-occurs", () => {
    const alone = run("Russell", "Russell spoke to media after the race.", "F1").drivers[0];
    const withTeam = run("Russell", "Russell and Mercedes spoke after the race.", "F1").drivers[0];
    expect(withTeam.confidence).toBeGreaterThan(alone.confidence);
  });
});

describe("associateArticle — meetings", () => {
  it("matches a GP name to the nearest season's meeting", () => {
    const r = run("Verstappen wins Las Vegas Grand Prix", null, "F1", [], new Date("2026-11-22T08:00:00Z"));
    expect(ids(r.meetings)).toEqual(["lv26"]);
    const r25 = run("Verstappen wins Las Vegas GP", null, "F1", [], new Date("2025-11-23T08:00:00Z"));
    expect(ids(r25.meetings)).toEqual(["lv25"]);
  });

  it("ignores location-only mentions without a race-weekend word nearby", () => {
    const r = run("F1 driver Leclerc buys new apartment in Monaco harbour district", null, "F1");
    expect(ids(r.meetings)).toEqual([]);
    expect(ids(r.drivers)).toEqual(["lec"]);
  });

  it("matches location mentions near a race word and picks the championship from context", () => {
    expect(ids(run("Leclerc on pole in Monaco", null, "F1", [], new Date("2026-06-06T16:00:00Z")).meetings)).toEqual(["mon26"]);
    expect(ids(run("Arthur Leclerc wins Monaco feature race", null, "F2", [], new Date("2026-06-07T12:00:00Z")).meetings)).toEqual(["f2mon26"]);
  });

  it("never matches Formula E E-Prix", () => {
    expect(ids(run("Monaco E-Prix: Formula E race report", null, null, [], new Date("2026-05-03T12:00:00Z")).meetings)).toEqual([]);
  });

  it("refuses a country alias that maps to two events in one season", () => {
    expect(ids(run("Sainz eager for home race in Spain", null, "F1", [], new Date("2026-06-01T12:00:00Z")).meetings)).toEqual([]);
  });

  it("matches circuit names (Yas Marina) in racing context", () => {
    expect(ids(run("Norris clinches title at Yas Marina", null, "F1").meetings)).toEqual(["abu26"]);
  });
});

describe("associateArticle — championships & relevance gate", () => {
  it("records the source hint and series named in the title", () => {
    const r = run("Audi hands F3 runner-up Slater F1 practice debut", null, "F3");
    const codes = Object.fromEntries(r.championships.map((c) => [c.code, c]));
    expect(codes.F3).toMatchObject({ confidence: 1, method: "SOURCE_METADATA" });
    expect(codes.F1.confidence).toBeGreaterThanOrEqual(0.9);
    expect(ids(r.drivers)).toEqual(["sla"]);
  });

  it("gates mixed feeds to single-seater content", () => {
    const wec = { title: "WEC: New manufacturers highlight 2027 entry list", excerpt: "Le Mans grid grows.", publishedAt: D, championshipHint: null };
    expect(isSingleSeaterRelevant(associateArticle(dict, wec), wec)).toBe(false);
    const f1Item = { title: "New era of V8s in Formula 1 confirmed", excerpt: null, publishedAt: D, championshipHint: null };
    expect(isSingleSeaterRelevant(associateArticle(dict, f1Item), f1Item)).toBe(true);
  });

  it("sets seasonYear from publish date", () => {
    expect(run("Anything", null, "F1").seasonYear).toBe(2026);
  });
});
