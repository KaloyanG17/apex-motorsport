/**
 * Season-entry derivation. A driver's seat is one stint per (driver, team) pair within a season;
 * a mid-season move therefore yields two entries (never an overwrite).
 */

export interface Appearance {
  driverId: string; // external or internal id — opaque here
  teamId: string;
  round: number;
  date: string; // ISO — meeting start
  endDate?: string; // ISO — meeting end
  carNumber: number | null;
}

export interface Stint {
  driverId: string;
  teamId: string;
  firstRound: number;
  lastRound: number;
  startDate: string;
  endDate: string;
  carNumber: number | null; // most frequent number in the stint
}

export function deriveStints(appearances: Appearance[]): Stint[] {
  const by = new Map<string, Appearance[]>();
  for (const a of appearances) {
    const k = `${a.driverId}\u0000${a.teamId}`;
    const arr = by.get(k);
    if (arr) arr.push(a);
    else by.set(k, [a]);
  }
  const out: Stint[] = [];
  for (const list of by.values()) {
    list.sort((a, b) => a.round - b.round);
    const first = list[0]!;
    const last = list[list.length - 1]!;
    const counts = new Map<number, number>();
    for (const a of list) if (a.carNumber != null) counts.set(a.carNumber, (counts.get(a.carNumber) ?? 0) + 1);
    let carNumber: number | null = null;
    let best = 0;
    for (const [n, c] of counts) if (c > best) [carNumber, best] = [n, c];
    out.push({
      driverId: first.driverId,
      teamId: first.teamId,
      firstRound: first.round,
      lastRound: last.round,
      startDate: first.date,
      endDate: last.endDate ?? last.date,
      carNumber,
    });
  }
  return out.sort((a, b) => a.driverId.localeCompare(b.driverId) || a.firstRound - b.firstRound);
}

export interface DatedEntry {
  startDate: Date | string | null;
  endDate: Date | string | null;
}

const ts = (d: Date | string | null) => (d == null ? null : typeof d === "string" ? Date.parse(d) : d.getTime());

/**
 * Which of a driver's entries covers a given instant. Falls back to the closest stint
 * (by start date) so practice/quali on the weekend of a switch still resolves.
 */
export function resolveEntryAt<T extends DatedEntry>(entries: T[], at: Date | string): T | null {
  if (!entries.length) return null;
  const t = ts(at)!;
  const covering = entries.filter((e) => {
    const s = ts(e.startDate);
    const en = ts(e.endDate);
    return (s == null || s - 3 * 86400_000 <= t) && (en == null || t <= en + 86400_000);
  });
  if (covering.length === 1) return covering[0]!;
  const pool = covering.length ? covering : entries;
  return [...pool].sort((a, b) => Math.abs((ts(a.startDate) ?? 0) - t) - Math.abs((ts(b.startDate) ?? 0) - t))[0]!;
}

/** The "current" entry of a list: latest end date (or start date). */
export function latestEntry<T extends DatedEntry>(entries: T[]): T | null {
  if (!entries.length) return null;
  return [...entries].sort((a, b) => (ts(b.endDate) ?? ts(b.startDate) ?? 0) - (ts(a.endDate) ?? ts(a.startDate) ?? 0))[0]!;
}
