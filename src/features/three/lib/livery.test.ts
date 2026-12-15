import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  deriveCarSpec,
  deriveHelmetSpec,
  inkOn,
  isOfficialAsset,
  mergeHelmetLivery,
  mixHex,
  normaliseHex,
} from "./livery";

describe("colour helpers", () => {
  it("normalises hex", () => {
    expect(normaliseHex("ABC")).toBe("#aabbcc");
    expect(normaliseHex("#3671C6")).toBe("#3671c6");
    expect(normaliseHex("nope", "#000000")).toBe("#000000");
    expect(normaliseHex(null, "#111111")).toBe("#111111");
  });
  it("mixes and picks ink", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(inkOn("#000000")).toBe("#ffffff");
    expect(inkOn("#ffffff")).toBe("#0b0c0e");
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });
});

describe("derived specs", () => {
  it("derives a representative helmet with distinct accent", () => {
    const h = deriveHelmetSpec({ primaryColor: "#3671C6", secondaryColor: "#3671C6", number: 1, code: "ver" });
    expect(h.base).toBe("#3671c6");
    expect(h.accent).not.toBe(h.base);
    expect(h.code).toBe("VER");
    expect(h.authenticity).toBe("REPRESENTATIVE");
    expect(isOfficialAsset(h)).toBe(false);
  });
  it("derives a car spec", () => {
    const c = deriveCarSpec({ primaryColor: "#ff8000", secondaryColor: "#47c7fc", championship: "F2" });
    expect(c.secondary).toBe("#47c7fc");
    expect(c.championship).toBe("F2");
  });
  it("never treats OFFICIAL without a model as official", () => {
    expect(isOfficialAsset({ authenticity: "OFFICIAL", modelUrl: null })).toBe(false);
    expect(isOfficialAsset({ authenticity: "OFFICIAL", modelUrl: "/m.glb" })).toBe(true);
  });
  it("merges stored livery JSON over the fallback", () => {
    const base = deriveHelmetSpec({ primaryColor: "#000000" });
    const m = mergeHelmetLivery(base, { accent: "#ff0000", visor: "#112233" });
    expect(m.accent).toBe("#ff0000");
    expect(m.visorTint).toBe("#112233");
    expect(m.base).toBe("#000000");
    expect(mergeHelmetLivery(base, "garbage")).toEqual(base);
  });
});
