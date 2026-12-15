import { describe, expect, it } from "vitest";
import { formatLapTime, formatSector, formatUtc, timingTone } from "./format";

describe("format", () => {
  it("lap times", () => {
    expect(formatLapTime(87335)).toBe("1:27.335");
    expect(formatLapTime(62005)).toBe("1:02.005");
    expect(formatLapTime(59999)).toBe("59.999");
    expect(formatLapTime(null)).toBe("—");
  });
  it("sectors", () => {
    expect(formatSector(18162)).toBe("18.162");
    expect(formatSector(null)).toBe("—");
  });
  it("UTC timestamps are deterministic", () => {
    expect(formatUtc("2026-12-06T14:38:27Z")).toBe("06 Dec 2026, 14:38 UTC");
    expect(formatUtc("2026-12-06T14:38:27Z", false)).toBe("14:38:27 UTC");
  });
  it("purple / green tones", () => {
    expect(timingTone(87335, 87335, 87335)).toBe("overall");
    expect(timingTone(87949, 87335, 87949)).toBe("personal");
    expect(timingTone(90325, 87335, 87949)).toBe("normal");
    expect(timingTone(null, 1, 1)).toBe("normal");
  });
});

import { buildQuery } from "../providers/query";
describe("OpenF1 query builder", () => {
  it("keeps comparison operators in the key without a duplicate '='", () => {
    expect(buildQuery({ session_key: 1, "date>=": "2026-12-05T14:58:04Z", "lap_number<": 3, x: null })).toBe(
      "?session_key=1&date>=2026-12-05T14%3A58%3A04Z&lap_number<3",
    );
    expect(buildQuery({ "date>": "2026-01-01T00:00:00+00:00" })).toBe("?date>2026-01-01T00%3A00%3A00%2B00%3A00");
  });
});
