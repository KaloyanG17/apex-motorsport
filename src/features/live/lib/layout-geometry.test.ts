import { describe, expect, it } from "vitest";
import { CarDataSchema, LapSchema, LocationSchema, parseRows } from "../providers/openf1-schemas";
import { buildGeometry, detectDrsZones, normaliseUnit, resampleClosed } from "./layout-geometry";
import { circuitKeyFor, normKey } from "./circuits";
// Real OpenF1 data: 2025 Abu Dhabi qualifying (session 9835), car 1, lap 17 (1:22.207).
import carData from "./__fixtures__/car_data-9835-1.json";
import location from "./__fixtures__/location-9835-1.json";
import lapRows from "./__fixtures__/lap-9835-1.json";

const lap = parseRows(LapSchema, lapRows)[0];
const input = {
  points: parseRows(LocationSchema, location).map((p) => ({ ts: Date.parse(p.date), x: p.x, y: p.y, z: p.z })),
  drs: parseRows(CarDataSchema, carData).map((c) => ({ ts: Date.parse(c.date), drs: c.drs })),
  lapStartTs: Date.parse(lap.date_start!),
  lapDurationMs: lap.lap_duration! * 1000,
  sectorMs: [lap.duration_sector_1! * 1000, lap.duration_sector_2! * 1000, lap.duration_sector_3! * 1000] as [number, number, number],
};

describe("buildGeometry (Yas Marina from real location data)", () => {
  const geo = buildGeometry(input)!;

  it("produces an evenly resampled closed loop in the unit frame", () => {
    expect(geo.points).toHaveLength(400);
    const xs = geo.points.map((p) => p[0]);
    const ys = geo.points.map((p) => p[1]);
    const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    expect(extent).toBeGreaterThan(1.9);
    expect(extent).toBeLessThanOrEqual(2.0001);
    for (const p of geo.points) for (const v of p) expect(Math.abs(v)).toBeLessThanOrEqual(1.0001);
    // closed: first and last points are neighbours
    const [a, b] = [geo.points[0], geo.points.at(-1)!];
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.05);
  });

  it("exposes the transform that maps raw OpenF1 coordinates into the unit frame", () => {
    const { cx, cy, scale } = geo.transform;
    expect(scale).toBeGreaterThan(0);
    // every raw sample, transformed, lies close to the derived centreline
    for (const p of input.points.filter((_, i) => i % 25 === 0)) {
      const u = [(p.x - cx) * scale, (p.y - cy) * scale];
      const d = Math.min(...geo.points.map((q) => Math.hypot(q[0] - u[0], q[1] - u[1])));
      expect(d).toBeLessThan(0.03);
    }
  });

  it("splits sectors from the lap's sector times", () => {
    expect(geo.sectors.map((s) => s.index)).toEqual([1, 2, 3]);
    expect(geo.sectors[0].startFraction).toBe(0);
    expect(geo.sectors[2].endFraction).toBe(1);
    expect(geo.sectors[0].endFraction).toBeGreaterThan(0.1);
    expect(geo.sectors[1].endFraction).toBeGreaterThan(geo.sectors[0].endFraction);
    expect(geo.sectors[1].endFraction).toBeLessThan(0.95);
  });

  it("finds a plausible number of (approximate) corners in lap order", () => {
    expect(geo.corners.length).toBeGreaterThanOrEqual(9);
    expect(geo.corners.length).toBeLessThanOrEqual(22);
    geo.corners.forEach((c, i) => {
      expect(c.number).toBe(i + 1);
      expect(c.label).toBe(`T${i + 1}`);
      if (i) expect(c.fraction).toBeGreaterThan(geo.corners[i - 1].fraction);
    });
  });

  it("derives DRS zones from drs ≥ 10 (2025 Yas has two activation zones)", () => {
    expect(geo.drsZones).toHaveLength(2);
    for (const z of geo.drsZones) expect(z.endFraction - z.startFraction).toBeGreaterThan(0.05);
  });

  it("returns no DRS zones when drs is null (2026+)", () => {
    const g = buildGeometry({ ...input, drs: input.drs.map((d) => ({ ...d, drs: null })) })!;
    expect(g.drsZones).toEqual([]);
  });

  it("refuses to build from too few samples", () => {
    expect(buildGeometry({ ...input, points: input.points.slice(0, 20) })).toBeNull();
  });
});

describe("geometry helpers", () => {
  it("resampleClosed spaces points evenly on a square", () => {
    const sq = [
      { ts: 0, x: 0, y: 0, z: 0 },
      { ts: 1, x: 10, y: 0, z: 0 },
      { ts: 2, x: 10, y: 10, z: 0 },
      { ts: 3, x: 0, y: 10, z: 0 },
    ];
    const r = resampleClosed(sq, 8);
    expect(r[1]).toEqual([5, 0, 0]);
    expect(r[2]).toEqual([10, 0, 0]);
    const n = normaliseUnit(r);
    expect(Math.max(...n.map((p) => p[0]))).toBe(1);
    expect(Math.min(...n.map((p) => p[1]))).toBe(-1);
  });
  it("detectDrsZones tolerates a single dropped sample", () => {
    const drs = [0, 12, 12, 8, 12, 12, 0, 0, 0].map((v, i) => ({ ts: i, drs: v }));
    expect(detectDrsZones(drs, (ts) => ts / 10)).toEqual([{ startFraction: 0.1, endFraction: 0.5 }]);
  });
});

describe("circuit mapping", () => {
  it("normalises identifiers", () => {
    expect(normKey("Yas_Marina")).toBe("yasmarina");
    expect(normKey("Autódromo Hermanos Rodríguez")).toBe("autodromohermanosrodriguez");
  });
  it("matches Jolpica-style DB circuits to OpenF1 circuit keys", () => {
    expect(circuitKeyFor({ slug: "yas_marina" })).toBe(70);
    expect(circuitKeyFor({ slug: "yas-marina", name: "Yas Marina Circuit" })).toBe(70);
    expect(circuitKeyFor({ slug: "x", name: "Circuit of the Americas", locality: "Austin" })).toBe(9);
    expect(circuitKeyFor({ slug: "red-bull-ring" })).toBe(19);
    expect(circuitKeyFor({ slug: "villeneuve" })).toBe(23);
    expect(circuitKeyFor({ slug: "f1-circuit-silverstone" })).toBe(2);
    expect(circuitKeyFor({ slug: "nurburgring" })).toBeNull();
  });
});
