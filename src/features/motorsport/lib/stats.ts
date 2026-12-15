/** Season statistics aggregated from REAL session results only (never estimated). */

export interface StatInput {
  sessionType: string;
  position: number | null;
  status: "CLASSIFIED" | "DNF" | "DNS" | "DSQ" | "NC";
  points: number;
}

export interface SeasonStats {
  starts: number;
  wins: number;
  podiums: number;
  poles: number;
  sprintWins: number;
  dnfs: number;
  bestFinish: number | null;
  pointsFromResults: number;
}

export function computeSeasonStats(rows: StatInput[]): SeasonStats {
  const races = rows.filter((r) => r.sessionType === "RACE");
  const sprints = rows.filter((r) => r.sessionType === "SPRINT");
  const classified = races.filter((r) => r.status === "CLASSIFIED" && r.position != null);
  return {
    starts: races.filter((r) => r.status !== "DNS").length,
    wins: classified.filter((r) => r.position === 1).length,
    podiums: classified.filter((r) => r.position! <= 3).length,
    poles: rows.filter((r) => r.sessionType === "QUALIFYING" && r.position === 1).length,
    sprintWins: sprints.filter((r) => r.status === "CLASSIFIED" && r.position === 1).length,
    dnfs: races.filter((r) => r.status === "DNF").length,
    bestFinish: classified.length ? Math.min(...classified.map((r) => r.position!)) : null,
    pointsFromResults: [...races, ...sprints].reduce((a, r) => a + r.points, 0),
  };
}
