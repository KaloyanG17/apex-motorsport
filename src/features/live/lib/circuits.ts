/**
 * OpenF1 circuit ↔ internal `Circuit` mapping.
 *
 * OpenF1 identifies circuits by a stable integer `circuit_key` (+ `circuit_short_name`, `location`).
 * Our DB `Circuit` rows come from Jolpica (Motorsport Data agent) — their slug/name/locality differ.
 * We match by normalised aliases: Jolpica circuitIds (e.g. "yas_marina"), common names and localities.
 * A DB circuit matches an OpenF1 circuit if ANY of its slug / name / locality normalises to an alias.
 * Keys verified against OpenF1 `sessions?year=2025|2026` (Dec 2026).
 */

export interface OpenF1CircuitRef {
  circuitKey: number;
  shortName: string;
  aliases: string[];
}

export const OPENF1_CIRCUITS: OpenF1CircuitRef[] = [
  { circuitKey: 63, shortName: "Sakhir", aliases: ["bahrain", "sakhir", "bahrain international circuit"] },
  { circuitKey: 10, shortName: "Melbourne", aliases: ["albert_park", "albert park", "albert park grand prix circuit", "melbourne"] },
  { circuitKey: 49, shortName: "Shanghai", aliases: ["shanghai", "shanghai international circuit"] },
  { circuitKey: 46, shortName: "Suzuka", aliases: ["suzuka", "suzuka circuit", "suzuka international racing course"] },
  { circuitKey: 149, shortName: "Jeddah", aliases: ["jeddah", "jeddah corniche circuit"] },
  { circuitKey: 151, shortName: "Miami", aliases: ["miami", "miami international autodrome", "miami gardens"] },
  { circuitKey: 6, shortName: "Imola", aliases: ["imola", "autodromo enzo e dino ferrari", "autodromo internazionale enzo e dino ferrari"] },
  { circuitKey: 22, shortName: "Monte Carlo", aliases: ["monaco", "circuit de monaco", "monte carlo", "monte-carlo"] },
  { circuitKey: 15, shortName: "Catalunya", aliases: ["catalunya", "circuit de barcelona-catalunya", "barcelona", "montmelo", "montmeló"] },
  { circuitKey: 23, shortName: "Montreal", aliases: ["villeneuve", "circuit gilles villeneuve", "circuit gilles-villeneuve", "montreal", "montréal"] },
  { circuitKey: 19, shortName: "Spielberg", aliases: ["red_bull_ring", "red bull ring", "spielberg"] },
  { circuitKey: 2, shortName: "Silverstone", aliases: ["silverstone", "silverstone circuit"] },
  { circuitKey: 7, shortName: "Spa-Francorchamps", aliases: ["spa", "circuit de spa-francorchamps", "spa-francorchamps", "spa francorchamps", "stavelot"] },
  { circuitKey: 4, shortName: "Hungaroring", aliases: ["hungaroring", "budapest", "mogyoród", "mogyorod"] },
  { circuitKey: 55, shortName: "Zandvoort", aliases: ["zandvoort", "circuit park zandvoort"] },
  { circuitKey: 39, shortName: "Monza", aliases: ["monza", "autodromo nazionale di monza", "autodromo nazionale monza"] },
  { circuitKey: 144, shortName: "Baku", aliases: ["baku", "baku city circuit"] },
  { circuitKey: 61, shortName: "Singapore", aliases: ["marina_bay", "marina bay", "marina bay street circuit", "singapore"] },
  { circuitKey: 9, shortName: "Austin", aliases: ["americas", "circuit of the americas", "austin", "cota"] },
  { circuitKey: 65, shortName: "Mexico City", aliases: ["rodriguez", "autódromo hermanos rodríguez", "autodromo hermanos rodriguez", "mexico city"] },
  { circuitKey: 14, shortName: "Interlagos", aliases: ["interlagos", "autódromo josé carlos pace", "autodromo jose carlos pace", "são paulo", "sao paulo"] },
  { circuitKey: 152, shortName: "Las Vegas", aliases: ["vegas", "las vegas", "las vegas strip street circuit", "las vegas street circuit"] },
  { circuitKey: 150, shortName: "Lusail", aliases: ["losail", "lusail", "losail international circuit", "lusail international circuit"] },
  { circuitKey: 70, shortName: "Yas Marina Circuit", aliases: ["yas_marina", "yas marina", "yas marina circuit", "yas island", "abu dhabi"] },
  { circuitKey: 153, shortName: "Madring", aliases: ["madring", "madrid", "circuito de madring", "ifema madrid"] },
  { circuitKey: 12, shortName: "Kuala Lumpur", aliases: ["sepang", "sepang international circuit", "kuala lumpur"] },
];

/** lowercase, strip accents and every non-alphanumeric (so "yas_marina", "yas-marina", "Yas Marina" all match). */
export function normKey(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const aliasIndex = new Map<string, number>();
for (const c of OPENF1_CIRCUITS) {
  for (const a of [...c.aliases, c.shortName]) aliasIndex.set(normKey(a), c.circuitKey);
}

/** Resolve an OpenF1 circuit_key from any of the DB circuit's identifiers (slug first). */
export function circuitKeyFor(dbCircuit: { slug?: string | null; name?: string | null; locality?: string | null }): number | null {
  for (const s of [dbCircuit.slug, dbCircuit.name, dbCircuit.locality]) {
    const k = aliasIndex.get(normKey(s));
    if (k != null) return k;
  }
  // slug may carry a prefix/suffix (e.g. "yas-marina-circuit-2026"): try contained aliases, longest first
  const slug = normKey(dbCircuit.slug);
  if (slug) {
    const hits = [...aliasIndex.entries()].filter(([a]) => a.length >= 4 && slug.includes(a)).sort((a, b) => b[0].length - a[0].length);
    if (hits[0]) return hits[0][1];
  }
  return null;
}

export function circuitRef(circuitKey: number): OpenF1CircuitRef | null {
  return OPENF1_CIRCUITS.find((c) => c.circuitKey === circuitKey) ?? null;
}
