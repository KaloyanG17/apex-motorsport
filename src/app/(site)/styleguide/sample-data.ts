/**
 * STYLEGUIDE SAMPLE DATA — fictional drivers/teams for demonstrating primitives only.
 * Not real people, not real results. Never import this outside /styleguide.
 */
import type { SelectItem } from "@/components/ui";

export const sampleTeams = [
  { slug: "northline", name: "Northline Racing", color: "#3671c6" },
  { slug: "vantage", name: "Vantage GP", color: "#27f4d2" },
  { slug: "solace", name: "Solace Motorsport", color: "#ff8000" },
  { slug: "corsa-rossa", name: "Corsa Rossa", color: "#e8002d" },
  { slug: "halden", name: "Halden F2", color: "#229971" },
  { slug: "meridian", name: "Meridian Junior", color: "#b6babd" },
] as const;

export const sampleDrivers: (SelectItem & { code: string; number: number; team: string })[] = [
  { value: "lena-hartmann", label: "Lena Hartmann", code: "HAR", number: 4, team: "northline", sublabel: "Northline Racing · #4", color: "#3671c6", imageUrl: null, group: "F1 · Drivers", keywords: ["HAR", "germany"] },
  { value: "theo-marchetti", label: "Théo Marchetti", code: "MAR", number: 16, team: "corsa-rossa", sublabel: "Corsa Rossa · #16", color: "#e8002d", imageUrl: null, group: "F1 · Drivers", keywords: ["MAR", "monaco"] },
  { value: "kai-okafor", label: "Kai Okafor", code: "OKA", number: 63, team: "vantage", sublabel: "Vantage GP · #63", color: "#27f4d2", imageUrl: "https://invalid.example/broken.jpg", group: "F1 · Drivers", keywords: ["OKA"] },
  { value: "sofia-lindqvist", label: "Sofia Lindqvist", code: "LIN", number: 81, team: "solace", sublabel: "Solace Motorsport · #81", color: "#ff8000", imageUrl: null, group: "F1 · Drivers", keywords: ["LIN", "sweden"] },
  { value: "mateo-ruiz", label: "Mateo Ruiz", code: "RUI", number: 7, team: "halden", sublabel: "Halden F2 · #7", color: "#229971", imageUrl: null, group: "F2 · Drivers", keywords: ["RUI", "spain"] },
  { value: "aiko-tanabe", label: "Aiko Tanabe", code: "TAN", number: 22, team: "meridian", sublabel: "Meridian Junior · #22", color: "#b6babd", imageUrl: null, group: "F3 · Drivers", keywords: ["TAN", "japan"] },
  { value: "noah-feld", label: "Noah Feld", code: "FEL", number: 30, team: "meridian", sublabel: "Meridian Junior · #30", color: "#b6babd", imageUrl: null, group: "F3 · Drivers", keywords: ["FEL"], disabled: true },
];

export const sampleRaces: SelectItem[] = [
  { value: "r1", label: "Coastal Grand Prix", sublabel: "Round 1 · Harbour Circuit", group: "Sample season" },
  { value: "r2", label: "Highland Grand Prix", sublabel: "Round 2 · Glen Ring", group: "Sample season" },
  { value: "r3", label: "Desert Night Race", sublabel: "Round 3 · Dune Park", group: "Sample season" },
  { value: "r4", label: "Lakeside Grand Prix", sublabel: "Round 4 · Lakeside Autodrome", group: "Sample season" },
];

export const sampleResults = [
  { pos: 1, driver: "Lena Hartmann", code: "HAR", team: "Northline Racing", color: "#3671c6", grid: 2, laps: 57, time: "1:32:04.118", gap: "", tyre: "HARD", tyreAge: 31, pts: 25 },
  { pos: 2, driver: "Théo Marchetti", code: "MAR", team: "Corsa Rossa", color: "#e8002d", grid: 1, laps: 57, time: "", gap: "+3.402", tyre: "HARD", tyreAge: 29, pts: 18 },
  { pos: 3, driver: "Sofia Lindqvist", code: "LIN", team: "Solace Motorsport", color: "#ff8000", grid: 6, laps: 57, time: "", gap: "+11.870", tyre: "MEDIUM", tyreAge: 18, pts: 15 },
  { pos: 4, driver: "Kai Okafor", code: "OKA", team: "Vantage GP", color: "#27f4d2", grid: 4, laps: 57, time: "", gap: "+19.006", tyre: "SOFT", tyreAge: 9, pts: 12 },
  { pos: 5, driver: "Mateo Ruiz", code: "RUI", team: "Halden F2", color: "#229971", grid: 3, laps: 56, time: "", gap: "1 LAP", tyre: "INTERMEDIATE", tyreAge: 4, pts: 10 },
] as const;
