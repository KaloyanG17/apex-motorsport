/**
 * DEVELOPMENT FIXTURES — F2 / F3 2026 roster and calendar ONLY.
 *
 * There is no public F2/F3 data API (checked 2026-12-15: fiaformula2.com / fiaformula3.com expose no
 * documented API and serve no robots.txt; Jolpica `/ergast/f2/...` → 404; OpenF1 is F1-only).
 * These rows are best-effort recollections of publicly announced 2026 line-ups/calendars and are
 * UNVERIFIED. Every row written from here is `isFixture = true`, `source = "fixture"` and badged in the UI.
 * NO results, standings, statistics or biographies are (or may be) fixtured.
 */
import type { ChampionshipCode } from "@/contracts/common";

export const FIXTURE_SEASON = 2026;

export interface FixtureTeam {
  name: string;
  primary: string;
  secondary: string | null;
  drivers: { first: string; last: string; nationality: string; number: number }[];
}

export interface FixtureCircuit {
  slug: string;
  name: string;
  locality: string;
  country: string;
}

export interface FixtureMeeting {
  round: number;
  name: string;
  country: string;
  circuit: FixtureCircuit;
  /** date (YYYY-MM-DD) of the Sunday/final race day */
  raceDay: string;
  /** track-local UTC offset in hours during the event (used to place local session times) */
  utcOffset: number;
}

const C = {
  albertPark: { slug: "albert-park", name: "Albert Park Grand Prix Circuit", locality: "Melbourne", country: "Australia" },
  monaco: { slug: "monaco", name: "Circuit de Monaco", locality: "Monte-Carlo", country: "Monaco" },
  catalunya: { slug: "catalunya", name: "Circuit de Barcelona-Catalunya", locality: "Montmeló", country: "Spain" },
  redBullRing: { slug: "red-bull-ring", name: "Red Bull Ring", locality: "Spielberg", country: "Austria" },
  silverstone: { slug: "silverstone", name: "Silverstone Circuit", locality: "Silverstone", country: "UK" },
  spa: { slug: "spa", name: "Circuit de Spa-Francorchamps", locality: "Spa", country: "Belgium" },
  hungaroring: { slug: "hungaroring", name: "Hungaroring", locality: "Budapest", country: "Hungary" },
  monza: { slug: "monza", name: "Autodromo Nazionale di Monza", locality: "Monza", country: "Italy" },
  madring: { slug: "madring", name: "Madring", locality: "Madrid", country: "Spain" },
  baku: { slug: "baku", name: "Baku City Circuit", locality: "Baku", country: "Azerbaijan" },
  losail: { slug: "losail", name: "Losail International Circuit", locality: "Lusail", country: "Qatar" },
  yasMarina: { slug: "yas-marina", name: "Yas Marina Circuit", locality: "Abu Dhabi", country: "UAE" },
} satisfies Record<string, FixtureCircuit>;

const F2_CALENDAR: FixtureMeeting[] = [
  { round: 1, name: "Melbourne", country: "Australia", circuit: C.albertPark, raceDay: "2026-03-08", utcOffset: 11 },
  { round: 2, name: "Monte Carlo", country: "Monaco", circuit: C.monaco, raceDay: "2026-06-07", utcOffset: 2 },
  { round: 3, name: "Barcelona", country: "Spain", circuit: C.catalunya, raceDay: "2026-06-14", utcOffset: 2 },
  { round: 4, name: "Spielberg", country: "Austria", circuit: C.redBullRing, raceDay: "2026-06-28", utcOffset: 2 },
  { round: 5, name: "Silverstone", country: "United Kingdom", circuit: C.silverstone, raceDay: "2026-07-05", utcOffset: 1 },
  { round: 6, name: "Spa-Francorchamps", country: "Belgium", circuit: C.spa, raceDay: "2026-07-19", utcOffset: 2 },
  { round: 7, name: "Budapest", country: "Hungary", circuit: C.hungaroring, raceDay: "2026-07-26", utcOffset: 2 },
  { round: 8, name: "Monza", country: "Italy", circuit: C.monza, raceDay: "2026-09-06", utcOffset: 2 },
  { round: 9, name: "Madrid", country: "Spain", circuit: C.madring, raceDay: "2026-09-13", utcOffset: 2 },
  { round: 10, name: "Baku", country: "Azerbaijan", circuit: C.baku, raceDay: "2026-09-26", utcOffset: 4 },
  { round: 11, name: "Lusail", country: "Qatar", circuit: C.losail, raceDay: "2026-11-29", utcOffset: 3 },
  { round: 12, name: "Yas Island", country: "United Arab Emirates", circuit: C.yasMarina, raceDay: "2026-12-06", utcOffset: 4 },
];

const F3_CALENDAR: FixtureMeeting[] = F2_CALENDAR.filter((m) =>
  ["albert-park", "monaco", "catalunya", "red-bull-ring", "silverstone", "spa", "hungaroring", "monza", "madring"].includes(m.circuit.slug),
).map((m, i) => ({ ...m, round: i + 1 }));

const d = (first: string, last: string, nationality: string, number: number) => ({ first, last, nationality, number });

const F2_TEAMS: FixtureTeam[] = [
  { name: "Invicta Racing", primary: "#C5D300", secondary: "#1A1A1A", drivers: [d("Joshua", "Dürksen", "PRY", 1), d("Roman", "Bilinski", "POL", 2)] },
  { name: "Hitech TGR", primary: "#E5E7EA", secondary: "#E30613", drivers: [d("Colton", "Herta", "USA", 3), d("Alex", "Dunne", "IRL", 4)] },
  { name: "Campos Racing", primary: "#E30613", secondary: "#FFCC00", drivers: [d("Nikola", "Tsolov", "BGR", 5), d("Noel", "León", "MEX", 6)] },
  { name: "DAMS Lucas Oil", primary: "#00A3E0", secondary: "#0B1F3A", drivers: [d("Kush", "Maini", "IND", 7), d("John", "Bennett", "GBR", 8)] },
  { name: "MP Motorsport", primary: "#FF6A13", secondary: "#1A1A1A", drivers: [d("Gabriele", "Minì", "ITA", 9), d("Oliver", "Goethe", "DEU", 10)] },
  { name: "Prema Racing", primary: "#D8001F", secondary: "#FFFFFF", drivers: [d("Mari", "Boya", "ESP", 11), d("Sebastián", "Montoya", "COL", 12)] },
  { name: "Rodin Motorsport", primary: "#8A8D91", secondary: "#111111", drivers: [d("Martinius", "Stenshorne", "NOR", 14), d("Alessandro", "Giusti", "FRA", 15)] },
  { name: "ART Grand Prix", primary: "#A0A6AD", secondary: "#000000", drivers: [d("Tasanapol", "Inthraphuvasak", "THA", 16), d("Ritomo", "Miyata", "JPN", 17)] },
  { name: "AIX Racing", primary: "#C8A24A", secondary: "#111111", drivers: [d("Cian", "Shields", "GBR", 20), d("Laurens", "van Hoepen", "NLD", 21)] },
  { name: "Van Amersfoort Racing", primary: "#FF8C1A", secondary: "#FFFFFF", drivers: [d("Rafael", "Villagómez", "MEX", 22), d("Max", "Esterson", "USA", 23)] },
  { name: "Trident", primary: "#1C3F94", secondary: "#E1E1E1", drivers: [d("Sami", "Meguetounif", "FRA", 24), d("Freddie", "Slater", "GBR", 25)] },
];

const F3_TEAMS: FixtureTeam[] = [
  { name: "Prema Racing", primary: "#D8001F", secondary: "#FFFFFF", drivers: [d("Ugo", "Ugochukwu", "USA", 1), d("Brando", "Badoer", "ITA", 2), d("James", "Wharton", "AUS", 3)] },
  { name: "Trident", primary: "#1C3F94", secondary: "#E1E1E1", drivers: [d("Noah", "Strømsted", "DNK", 4), d("Charlie", "Wurz", "AUT", 5), d("Théophile", "Naël", "FRA", 6)] },
  { name: "MP Motorsport", primary: "#FF6A13", secondary: "#1A1A1A", drivers: [d("Mattia", "Colnaghi", "ITA", 7), d("Tim", "Tramnitz", "DEU", 8), d("Bruno", "del Pino", "ESP", 9)] },
  { name: "Campos Racing", primary: "#E30613", secondary: "#FFCC00", drivers: [d("Nicola", "Lacorte", "ITA", 10), d("Garrett", "Berry", "USA", 11), d("Christian", "Ho", "SGP", 12)] },
  { name: "Hitech TGR", primary: "#E5E7EA", secondary: "#E30613", drivers: [d("Gerrard", "Xie", "CHN", 14), d("Ivan", "Domingues", "BRA", 15), d("Ernesto", "Rivera", "MEX", 16)] },
  { name: "ART Grand Prix", primary: "#A0A6AD", secondary: "#000000", drivers: [d("Kanato", "Le", "JPN", 17), d("Enzo", "Deligny", "FRA", 18), d("Tuukka", "Taponen", "FIN", 19)] },
  { name: "Van Amersfoort Racing", primary: "#FF8C1A", secondary: "#FFFFFF", drivers: [d("Joseph", "Loake", "GBR", 20), d("Thomas", "Strauven", "BEL", 21), d("Jesse", "Carrasquedo", "MEX", 22)] },
  { name: "Rodin Motorsport", primary: "#8A8D91", secondary: "#111111", drivers: [d("Callum", "Voisin", "GBR", 23), d("Louis", "Sharp", "NZL", 24), d("Matías", "Zagazeta", "PER", 25)] },
  { name: "AIX Racing", primary: "#C8A24A", secondary: "#111111", drivers: [d("Rashid", "Al Dhaheri", "ARE", 26), d("Nicolás", "Baptiste", "COL", 27), d("Pedro", "Clerot", "BRA", 28)] },
  { name: "DAMS Lucas Oil", primary: "#00A3E0", secondary: "#0B1F3A", drivers: [d("Christian", "Mansell", "AUS", 29), d("Alessandro", "Kreutz", "ARG", 30), d("Santiago", "Ramos", "MEX", 31)] },
];

export const FIXTURES: Record<Exclude<ChampionshipCode, "F1">, { teams: FixtureTeam[]; calendar: FixtureMeeting[]; sessions: FixtureSessionTemplate[] }> = {
  F2: {
    teams: F2_TEAMS,
    calendar: F2_CALENDAR,
    sessions: [
      { type: "PRACTICE_1", name: "Practice", dayOffset: -2, localTime: "11:05" },
      { type: "QUALIFYING", name: "Qualifying", dayOffset: -2, localTime: "15:00" },
      { type: "SPRINT", name: "Sprint Race", dayOffset: -1, localTime: "14:15" },
      { type: "RACE", name: "Feature Race", dayOffset: 0, localTime: "10:00" },
    ],
  },
  F3: {
    teams: F3_TEAMS,
    calendar: F3_CALENDAR,
    sessions: [
      { type: "PRACTICE_1", name: "Practice", dayOffset: -2, localTime: "09:00" },
      { type: "QUALIFYING", name: "Qualifying", dayOffset: -2, localTime: "13:30" },
      { type: "SPRINT", name: "Sprint Race", dayOffset: -1, localTime: "10:15" },
      { type: "RACE", name: "Feature Race", dayOffset: 0, localTime: "08:30" },
    ],
  },
};

export interface FixtureSessionTemplate {
  type: "PRACTICE_1" | "QUALIFYING" | "SPRINT" | "RACE";
  name: string;
  dayOffset: number;
  localTime: string;
}

/** Local wall-clock on raceDay+dayOffset at a fixed UTC offset → ISO UTC. */
export function fixtureSessionStart(raceDay: string, dayOffset: number, localTime: string, utcOffset: number): string {
  const base = Date.parse(`${raceDay}T${localTime}:00Z`);
  return new Date(base + dayOffset * 86400_000 - utcOffset * 3600_000).toISOString();
}
