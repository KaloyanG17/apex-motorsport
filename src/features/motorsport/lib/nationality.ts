/**
 * Jolpica reports nationality as a demonym ("British"). The schema stores ISO 3166-1 alpha-3
 * where known; unknown demonyms are stored verbatim.
 */
const DEMONYM_TO_ISO3: Record<string, string> = {
  American: "USA",
  Argentine: "ARG",
  Argentinian: "ARG",
  Australian: "AUS",
  Austrian: "AUT",
  Belgian: "BEL",
  Brazilian: "BRA",
  British: "GBR",
  Canadian: "CAN",
  Chinese: "CHN",
  Colombian: "COL",
  Czech: "CZE",
  Danish: "DNK",
  Dutch: "NLD",
  Estonian: "EST",
  Finnish: "FIN",
  French: "FRA",
  German: "DEU",
  Hungarian: "HUN",
  Indian: "IND",
  Indonesian: "IDN",
  Irish: "IRL",
  Israeli: "ISR",
  Italian: "ITA",
  Japanese: "JPN",
  Malaysian: "MYS",
  Mexican: "MEX",
  Monegasque: "MCO",
  "New Zealander": "NZL",
  Norwegian: "NOR",
  Polish: "POL",
  Portuguese: "PRT",
  Russian: "RUS",
  Spanish: "ESP",
  Swedish: "SWE",
  Swiss: "CHE",
  Thai: "THA",
  Venezuelan: "VEN",
  Bulgarian: "BGR",
  Emirati: "ARE",
  Paraguayan: "PRY",
  Peruvian: "PER",
  Chilean: "CHL",
  Turkish: "TUR",
  "South African": "ZAF",
  Korean: "KOR",
  Kazakh: "KAZ",
  Liechtensteiner: "LIE",
  Uruguayan: "URY",
  Romanian: "ROU",
  Lithuanian: "LTU",
};

const ISO3_TO_DEMONYM: Record<string, string> = Object.fromEntries(
  Object.entries(DEMONYM_TO_ISO3).reverse().map(([d, i]) => [i, d]),
);

export function nationalityToIso3(demonym: string | null | undefined): string | null {
  if (!demonym) return null;
  return DEMONYM_TO_ISO3[demonym.trim()] ?? demonym.trim();
}

/** Display label for a stored nationality value (ISO3 → demonym; anything else verbatim). */
export function nationalityLabel(v: string | null | undefined): string | null {
  if (!v) return null;
  return ISO3_TO_DEMONYM[v] ?? v;
}
