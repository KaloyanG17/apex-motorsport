import { describe, expect, it } from "vitest";
import {
  applyTrackTransform,
  computeTrackTransform,
  cumulativeLengths,
  fractionInRange,
  nearestFraction,
  normaliseTrackPoints,
  parseCircuitLayout,
  pointAtFraction,
  rangeLength,
  sectorAt,
  wrapFraction,
  type Vec3Tuple,
} from "./circuit-layout";

// 4 x 2 rectangle loop in provider units, offset from origin
const rect: Vec3Tuple[] = [
  [100, 50, 10],
  [500, 50, 10],
  [500, 250, 10],
  [100, 250, 10],
];

describe("normalisation", () => {
  it("centres on the horizontal bbox and scales the larger extent to [-1, 1]", () => {
    const t = computeTrackTransform(rect);
    expect(t.cx).toBe(300);
    expect(t.cy).toBe(150);
    expect(t.scale).toBeCloseTo(2 / 400);
    const { points } = normaliseTrackPoints(rect);
    expect(points[0][0]).toBeCloseTo(-1);
    expect(points[1][0]).toBeCloseTo(1);
    expect(points[0][1]).toBeCloseTo(-0.5);
    expect(points[2][1]).toBeCloseTo(0.5);
    expect(points[0][2]).toBeCloseTo(0);
  });

  it("maps raw telemetry positions into the same frame", () => {
    const t = computeTrackTransform(rect);
    expect(applyTrackTransform([300, 150, 10], t)).toEqual([0, 0, 0]);
  });

  it("handles degenerate input", () => {
    expect(computeTrackTransform([])).toEqual({ cx: 0, cy: 0, cz: 0, scale: 1 });
    expect(computeTrackTransform([[1, 1, 1]]).scale).toBe(1);
  });
});

describe("fraction → point", () => {
  const { points } = normaliseTrackPoints(rect); // perimeter: 2+1+2+1 = 6
  it("computes closed cumulative lengths", () => {
    const cum = cumulativeLengths(points, true);
    expect(cum).toHaveLength(5);
    expect(cum[4]).toBeCloseTo(6);
  });
  it("interpolates along arc length", () => {
    expect(pointAtFraction(points, 0)).toEqual(points[0]);
    const p = pointAtFraction(points, 1 / 6); // halfway along first edge
    expect(p[0]).toBeCloseTo(0);
    expect(p[1]).toBeCloseTo(-0.5);
    const q = pointAtFraction(points, 0.5); // opposite corner
    expect(q[0]).toBeCloseTo(1);
    expect(q[1]).toBeCloseTo(0.5);
  });
  it("wraps fractions", () => {
    expect(pointAtFraction(points, 1)[0]).toBeCloseTo(-1);
    expect(pointAtFraction(points, -0.5)[0]).toBeCloseTo(1);
    expect(wrapFraction(1.25)).toBeCloseTo(0.25);
    expect(wrapFraction(-0.25)).toBeCloseTo(0.75);
    expect(wrapFraction(Number.NaN)).toBe(0);
  });
  it("finds the nearest fraction (inverse)", () => {
    for (const f of [0.05, 0.3, 0.62, 0.9]) {
      const p = pointAtFraction(points, f);
      expect(nearestFraction(points, p)).toBeCloseTo(f, 5);
    }
  });
});

describe("ranges & sectors", () => {
  it("handles wrapping ranges", () => {
    expect(fractionInRange(0.95, 0.9, 0.1)).toBe(true);
    expect(fractionInRange(0.05, 0.9, 0.1)).toBe(true);
    expect(fractionInRange(0.5, 0.9, 0.1)).toBe(false);
    expect(rangeLength(0.9, 0.1)).toBeCloseTo(0.2);
    expect(rangeLength(0.2, 0.5)).toBeCloseTo(0.3);
  });
  it("finds sector index", () => {
    const layout = {
      sectors: [
        { index: 1 as const, startFraction: 0, endFraction: 0.3 },
        { index: 2 as const, startFraction: 0.3, endFraction: 0.7 },
        { index: 3 as const, startFraction: 0.7, endFraction: 1 },
      ],
    };
    expect(sectorAt(layout, 0.1)).toBe(1);
    expect(sectorAt(layout, 0.5)).toBe(2);
    expect(sectorAt(layout, 0.99)).toBe(3);
    expect(sectorAt({ sectors: [] }, 0.5)).toBeNull();
  });
});

describe("parseCircuitLayout", () => {
  it("validates and defaults", () => {
    const l = parseCircuitLayout({ circuitSlug: "x", name: "X", points: rect });
    expect(l?.authenticity).toBe("REPRESENTATIVE");
    expect(l?.corners).toEqual([]);
  });
  it("rejects junk", () => {
    expect(parseCircuitLayout({ points: [[1, 2]] })).toBeNull();
    expect(parseCircuitLayout(null)).toBeNull();
  });
});
