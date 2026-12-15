import type { ChampionshipCode } from "@/contracts/common";
import { parseScope } from "@/lib/url-state/championship-scope";

type SP = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Active championship from the shared `?c=` scope: first selected code; no `c` → F1. */
export function championshipFromParams(sp: SP): ChampionshipCode {
  if (sp.c == null || sp.c === "") return "F1";
  return parseScope(sp.c)[0] ?? "F1";
}

export function seasonFromParams(sp: SP): number | undefined {
  const v = Number.parseInt(first(sp.season) ?? "", 10);
  return Number.isFinite(v) && v >= 1950 && v <= 2100 ? v : undefined;
}

export function stringParam(sp: SP, key: string): string | undefined {
  const v = first(sp[key])?.trim();
  return v ? v.slice(0, 100) : undefined;
}
