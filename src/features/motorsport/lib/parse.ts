/** Pure parsing helpers for Ergast/Jolpica payloads. */

export type ResultStatusCode = "CLASSIFIED" | "DNF" | "DNS" | "DSQ" | "NC";

export function toInt(v: string | number | null | undefined): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

export function toFloat(v: string | number | null | undefined): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number.parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

/** "1:23.456" | "83.456" | "1:02:03.456" → milliseconds. Returns null for empty/invalid. */
export function parseLapTime(s: string | null | undefined): number | null {
  if (!s) return null;
  const t = s.trim();
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(t)) return null;
  const parts = t.split(":");
  let seconds = 0;
  for (const p of parts) seconds = seconds * 60 + Number.parseFloat(p);
  return Number.isFinite(seconds) ? Math.round(seconds * 1000) : null;
}

/**
 * Ergast positionText: number → classified; R retired; D disqualified; E excluded; W withdrawn;
 * F failed to qualify; N not classified. `status` text ("Did not start", "+1 Lap", …) refines it.
 */
export function mapResultStatus(positionText: string | null | undefined, statusText: string | null | undefined): ResultStatusCode {
  const st = (statusText ?? "").toLowerCase();
  if (st.includes("did not start") || st === "withdrew" || st.includes("withdrawn")) return "DNS";
  if (st.includes("disqualified") || st.includes("excluded")) return "DSQ";
  const pt = (positionText ?? "").trim().toUpperCase();
  if (/^\d+$/.test(pt)) return "CLASSIFIED";
  switch (pt) {
    case "R":
      return "DNF";
    case "D":
    case "E":
      return "DSQ";
    case "W":
      return "DNS";
    case "F":
    case "N":
      return "NC";
    default:
      return st === "finished" || st.startsWith("+") || st === "lapped" ? "CLASSIFIED" : "NC";
  }
}

/** Best (minimum) of the provided lap-time strings — used for qualifying Q1/Q2/Q3. */
export function bestOf(times: (string | null | undefined)[]): number | null {
  const ms = times.map(parseLapTime).filter((x): x is number => x != null);
  return ms.length ? Math.min(...ms) : null;
}

/** Combine an Ergast date ("2025-03-16") and optional time ("04:00:00Z") into an ISO string (UTC). */
export function combineDateTime(date: string, time?: string | null): string {
  const t = time ? (time.endsWith("Z") ? time : `${time}Z`) : "00:00:00Z";
  return new Date(`${date}T${t}`).toISOString();
}
