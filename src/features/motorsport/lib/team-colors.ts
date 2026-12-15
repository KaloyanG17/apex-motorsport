/**
 * Hand-maintained team colour fallback keyed by Jolpica constructorId.
 * Primary source for current seasons is OpenF1 `/drivers` (team_colour); this map covers
 * seasons/teams OpenF1 doesn't (pre-2023) or when OpenF1 is unreachable.
 * Values approximate the broadcast graphics colours; they are identity accents, not data.
 */
export const TEAM_COLORS: Record<string, { primary: string; secondary?: string }> = {
  // current
  red_bull: { primary: "#3671C6", secondary: "#FFD700" },
  mercedes: { primary: "#27F4D2", secondary: "#000000" },
  ferrari: { primary: "#E8002D", secondary: "#FFEB00" },
  mclaren: { primary: "#FF8000", secondary: "#47C7FC" },
  aston_martin: { primary: "#229971", secondary: "#CEDC00" },
  alpine: { primary: "#0093CC", secondary: "#FF87BC" },
  williams: { primary: "#64C4FF", secondary: "#041E42" },
  rb: { primary: "#6692FF", secondary: "#FFFFFF" },
  haas: { primary: "#B6BABD", secondary: "#E6002B" },
  sauber: { primary: "#52E252", secondary: "#000000" },
  audi: { primary: "#F50537", secondary: "#BBBBBB" },
  cadillac: { primary: "#909090", secondary: "#000000" },
  // historical (for career rows)
  alphatauri: { primary: "#5E8FAA", secondary: "#FFFFFF" },
  toro_rosso: { primary: "#469BFF", secondary: "#C80000" },
  alfa: { primary: "#C92D4B", secondary: "#FFFFFF" },
  racing_point: { primary: "#F596C8", secondary: "#FFFFFF" },
  force_india: { primary: "#F596C8", secondary: "#FF8000" },
  renault: { primary: "#FFF500", secondary: "#000000" },
  lotus_f1: { primary: "#FFB800", secondary: "#000000" },
  manor: { primary: "#323232", secondary: "#ED1C24" },
  marussia: { primary: "#6E0000", secondary: "#FFFFFF" },
  caterham: { primary: "#005030", secondary: "#FFD700" },
  hrt: { primary: "#B2945E", secondary: "#000000" },
  virgin: { primary: "#C82E37", secondary: "#000000" },
  lotus_racing: { primary: "#005030", secondary: "#FFD700" },
  brawn: { primary: "#B8FD6E", secondary: "#FFFFFF" },
  bmw_sauber: { primary: "#FFFFFF", secondary: "#0066B1" },
  toyota: { primary: "#E30613", secondary: "#FFFFFF" },
  honda: { primary: "#FFFFFF", secondary: "#E40521" },
  super_aguri: { primary: "#E40521", secondary: "#FFFFFF" },
  spyker: { primary: "#FF6600", secondary: "#FFFFFF" },
  spyker_mf1: { primary: "#FF6600", secondary: "#FFFFFF" },
  mf1: { primary: "#E40521", secondary: "#FFFFFF" },
  midland: { primary: "#E40521", secondary: "#FFFFFF" },
  jordan: { primary: "#FFD700", secondary: "#000000" },
  minardi: { primary: "#000000", secondary: "#FFFFFF" },
  jaguar: { primary: "#00573F", secondary: "#FFFFFF" },
  bar: { primary: "#FFFFFF", secondary: "#E40521" },
  arrows: { primary: "#FF8000", secondary: "#000000" },
  prost: { primary: "#003399", secondary: "#FFFFFF" },
};

export const NEUTRAL_TEAM_COLOR = "#6B7482";

export function normaliseHex(v: string | null | undefined): string | null {
  if (!v) return null;
  const s = v.trim().replace(/^#/, "");
  return /^[0-9a-fA-F]{6}$/.test(s) ? `#${s.toUpperCase()}` : null;
}

export function teamColorFor(constructorId: string, override?: string | null): { primary: string; secondary: string | null } {
  const o = normaliseHex(override);
  const m = TEAM_COLORS[constructorId];
  return { primary: o ?? m?.primary ?? NEUTRAL_TEAM_COLOR, secondary: m?.secondary ?? null };
}
