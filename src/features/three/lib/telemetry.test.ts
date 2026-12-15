import { describe, expect, it } from "vitest";
import type { TelemetrySample } from "@/contracts/live";
import { channelAvailable, findSegment, interpolateSample, prepareTelemetry, seriesFor, timeAtDistance } from "./telemetry";

const s = (t: number, x: number, speedKph: number | null, gear: number | null = 3, extra: Partial<TelemetrySample> = {}): TelemetrySample => ({
  t,
  x,
  y: 0,
  z: 0,
  speedKph,
  throttle: 50,
  brake: 0,
  gear,
  rpm: 10000,
  ...extra,
});

describe("prepareTelemetry", () => {
  it("sorts, de-duplicates and integrates distance from speed", () => {
    // 36 km/h = 10 m/s for 1 s each → 10 m segments
    const prep = prepareTelemetry([s(2000, 20, 36), s(0, 0, 36), s(1000, 10, 36), s(1000, 99, 36)]);
    expect(prep.samples.map((x) => x.t)).toEqual([0, 1000, 2000]);
    expect(prep.distanceSource).toBe("speed");
    expect(prep.distance).toEqual([0, 10, 20]);
    expect(prep.durationMs).toBe(2000);
    expect(prep.hasPositions).toBe(true);
  });

  it("falls back to positional distance when speed is mostly missing", () => {
    const prep = prepareTelemetry([s(0, 0, null), s(1000, 3, null), s(2000, 7, 10)]);
    expect(prep.distanceSource).toBe("position");
    expect(prep.totalDistance).toBeCloseTo(7);
  });

  it("detects missing positions", () => {
    const prep = prepareTelemetry([s(0, 0, 100), s(1000, 0, 100)]);
    expect(prep.hasPositions).toBe(false);
  });

  it("handles empty input", () => {
    const prep = prepareTelemetry([]);
    expect(prep.samples).toHaveLength(0);
    expect(interpolateSample(prep, 100)).toBeNull();
  });
});

describe("interpolation", () => {
  const prep = prepareTelemetry([s(0, 0, 100, 3), s(1000, 10, 200, 4), s(2000, 30, 100, 5)]);

  it("binary searches segments", () => {
    expect(findSegment(prep.samples, -5)).toBe(0);
    expect(findSegment(prep.samples, 1500)).toBe(1);
    expect(findSegment(prep.samples, 99999)).toBe(1);
  });

  it("lerps continuous channels and steps gear", () => {
    const m = interpolateSample(prep, 500)!;
    expect(m.x).toBeCloseTo(5);
    expect(m.speedKph).toBeCloseTo(150);
    expect(m.gear).toBe(3);
    const n = interpolateSample(prep, 1000)!;
    expect(n.gear).toBe(4);
  });

  it("clamps time and reports progress", () => {
    expect(interpolateSample(prep, -100)!.progress).toBe(0);
    const end = interpolateSample(prep, 1e9)!;
    expect(end.progress).toBeCloseTo(1);
    expect(end.t).toBe(2000);
  });

  it("keeps nulls when a channel is missing", () => {
    const p = prepareTelemetry([s(0, 0, 100, null, { throttle: null }), s(1000, 1, 100, null, { throttle: null })]);
    const m = interpolateSample(p, 500)!;
    expect(m.throttle).toBeNull();
    expect(m.gear).toBeNull();
    expect(channelAvailable(p, "throttle")).toBe(false);
  });

  it("inverts distance → time", () => {
    const d = interpolateSample(prep, 1300)!.distance;
    expect(timeAtDistance(prep, d)).toBeCloseTo(1300, 3);
  });

  it("builds thinned chart series including the last point", () => {
    const big = prepareTelemetry(Array.from({ length: 1001 }, (_, i) => s(i * 10, i, 100 + (i % 7))));
    const series = seriesFor(big, "speedKph", 100);
    expect(series.length).toBeLessThanOrEqual(102);
    expect(series[series.length - 1][0]).toBeCloseTo(big.totalDistance);
  });
});
