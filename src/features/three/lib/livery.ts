/**
 * Livery specs for procedural REPRESENTATIVE models + pure colour helpers.
 * Client-, server- and seed-safe (relative imports only, no server-only, no three.js).
 */
import { z } from "zod";

export type ChampionshipCodeLite = "F1" | "F2" | "F3";
export type Authenticity = "OFFICIAL" | "REPRESENTATIVE";

interface AssetMeta {
  /** Defaults to REPRESENTATIVE. OFFICIAL is only honoured when modelUrl is present. */
  authenticity?: Authenticity;
  /** GLB url for an official, licensed model. */
  modelUrl?: string | null;
  label?: string | null;
  credit?: string | null;
  licence?: string | null;
  seasonYear?: number | null;
  /** "asset" = HelmetAsset/CarAsset row; "derived" = computed from team colours */
  origin?: "asset" | "derived";
}

export interface HelmetSpec extends AssetMeta {
  base: string;
  accent: string;
  stripe: string;
  visorTint: string;
  number?: number | null;
  code?: string | null;
}

export interface CarSpec extends AssetMeta {
  primary: string;
  secondary: string;
  accent: string;
  number?: number | null;
  championship?: ChampionshipCodeLite;
  /** sidewall compound colour ring (defaults to soft/red) */
  tyreCompound?: "SOFT" | "MEDIUM" | "HARD" | "INTERMEDIATE" | "WET";
}

export const AUTHENTICITY_LABEL = "Representative model — not an official team asset";

/** True only for an OFFICIAL asset that actually has a model to load. */
export function isOfficialAsset(spec: AssetMeta | null | undefined): boolean {
  return !!spec && spec.authenticity === "OFFICIAL" && !!spec.modelUrl;
}

// ───────────────────────── colours ─────────────────────────

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Normalise "#abc" / "abc" / "#AABBCC" to "#aabbcc"; returns fallback when invalid. */
export function normaliseHex(input: string | null | undefined, fallback = "#8a8f98"): string {
  if (!input) return fallback;
  const m = HEX.exec(input.trim());
  if (!m) return fallback;
  let h = m[1].toLowerCase();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return `#${h}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = normaliseHex(hex).slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Linear mix a→b by k (0..1) in sRGB space. */
export function mixHex(a: string, b: string, k: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]);
}

/** WCAG relative luminance 0..1. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Black or white, whichever reads better on `hex`. */
export function inkOn(hex: string): "#0b0c0e" | "#ffffff" {
  return contrastRatio(hex, "#ffffff") >= contrastRatio(hex, "#0b0c0e") ? "#ffffff" : "#0b0c0e";
}

/** Euclidean RGB distance 0..441. */
export function colourDistance(a: string, b: string): number {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** Pick `candidate` unless it is too close to `base`; then fall back to a tint/shade of base. */
function distinct(base: string, candidate: string | null | undefined, minDistance = 90): string {
  const c = candidate ? normaliseHex(candidate, "") : "";
  if (c && colourDistance(base, c) >= minDistance) return c;
  return luminance(base) > 0.35 ? mixHex(base, "#000000", 0.55) : mixHex(base, "#ffffff", 0.6);
}

// ───────────────────────── derivation ─────────────────────────

export interface DeriveInput {
  primaryColor: string | null | undefined;
  secondaryColor?: string | null;
  number?: number | null;
  code?: string | null;
  championship?: ChampionshipCodeLite | null;
  seasonYear?: number | null;
}

/**
 * Representative helmet design derived from TEAM colours. It is deliberately generic — it is NOT
 * the driver's real helmet design and must always be labelled as representative.
 */
export function deriveHelmetSpec(input: DeriveInput): HelmetSpec {
  const base = normaliseHex(input.primaryColor);
  const accent = distinct(base, input.secondaryColor);
  const stripe = inkOn(base) === "#ffffff" ? mixHex("#ffffff", accent, 0.15) : mixHex("#0b0c0e", accent, 0.2);
  return {
    base,
    accent,
    stripe,
    visorTint: "#20242c",
    number: input.number ?? null,
    code: input.code ? input.code.toUpperCase().slice(0, 3) : null,
    authenticity: "REPRESENTATIVE",
    modelUrl: null,
    label: "Representative helmet (team colours)",
    seasonYear: input.seasonYear ?? null,
    origin: "derived",
  };
}

export function deriveCarSpec(input: DeriveInput): CarSpec {
  const primary = normaliseHex(input.primaryColor);
  const secondary = distinct(primary, input.secondaryColor);
  const accent = distinct(primary, contrastRatio(primary, "#ffffff") > 2.2 ? "#ffffff" : "#0b0c0e");
  return {
    primary,
    secondary,
    accent,
    number: input.number ?? null,
    championship: input.championship ?? "F1",
    authenticity: "REPRESENTATIVE",
    modelUrl: null,
    label: "Representative car (team colours)",
    seasonYear: input.seasonYear ?? null,
    origin: "derived",
  };
}

// ───────────────────────── stored liverySpec JSON ─────────────────────────

const hexish = z.string().regex(HEX);

/** Shape of HelmetAsset.liverySpec (all optional so partial specs merge over the derived default). */
export const HelmetLiveryJsonSchema = z
  .object({
    base: hexish.optional(),
    accent: hexish.optional(),
    stripe: hexish.optional(),
    visor: hexish.optional(), // schema comment uses `visor`
    visorTint: hexish.optional(),
    number: z.number().int().nullable().optional(),
    code: z.string().max(4).nullable().optional(),
  })
  .partial();

export const CarLiveryJsonSchema = z
  .object({
    primary: hexish.optional(),
    secondary: hexish.optional(),
    accent: hexish.optional(),
    number: z.number().int().nullable().optional(),
  })
  .partial();

export function mergeHelmetLivery(fallback: HelmetSpec, json: unknown): HelmetSpec {
  const r = HelmetLiveryJsonSchema.safeParse(json ?? {});
  if (!r.success) return fallback;
  const j = r.data;
  return {
    ...fallback,
    base: j.base ? normaliseHex(j.base) : fallback.base,
    accent: j.accent ? normaliseHex(j.accent) : fallback.accent,
    stripe: j.stripe ? normaliseHex(j.stripe) : fallback.stripe,
    visorTint: normaliseHex(j.visorTint ?? j.visor, fallback.visorTint),
    number: j.number !== undefined ? j.number : fallback.number,
    code: j.code !== undefined ? j.code : fallback.code,
  };
}

export function mergeCarLivery(fallback: CarSpec, json: unknown): CarSpec {
  const r = CarLiveryJsonSchema.safeParse(json ?? {});
  if (!r.success) return fallback;
  const j = r.data;
  return {
    ...fallback,
    primary: j.primary ? normaliseHex(j.primary) : fallback.primary,
    secondary: j.secondary ? normaliseHex(j.secondary) : fallback.secondary,
    accent: j.accent ? normaliseHex(j.accent) : fallback.accent,
    number: j.number !== undefined ? j.number : fallback.number,
  };
}

export const TYRE_COMPOUND_COLOURS: Record<NonNullable<CarSpec["tyreCompound"]>, string> = {
  SOFT: "#ff3333",
  MEDIUM: "#ffd400",
  HARD: "#eeeeee",
  INTERMEDIATE: "#39b54a",
  WET: "#0072c6",
};
