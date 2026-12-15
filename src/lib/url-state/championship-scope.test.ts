import { describe, expect, it } from "vitest";
import { isAllScope, parseScope, sameScope, serializeScope, withScope } from "./championship-scope";

describe("championship scope", () => {
  it("treats missing / empty / invalid as all", () => {
    expect(parseScope(null)).toEqual(["F1", "F2", "F3"]);
    expect(parseScope("")).toEqual(["F1", "F2", "F3"]);
    expect(parseScope("F9,X")).toEqual(["F1", "F2", "F3"]);
    expect(isAllScope(parseScope(undefined))).toBe(true);
  });

  it("parses, normalises order and case", () => {
    expect(parseScope("f3,F1,F1")).toEqual(["F1", "F3"]);
    expect(parseScope(["F2", "F1"])).toEqual(["F1", "F2"]);
  });

  it("serialises all as null", () => {
    expect(serializeScope(["F1", "F2", "F3"])).toBeNull();
    expect(serializeScope(["F3", "F1"])).toBe("F1,F3");
    expect(sameScope(["F3", "F1"], ["F1", "F3"])).toBe(true);
  });

  it("sets c on an href, preserving other params and hash", () => {
    expect(withScope("/news?drivers=a,b#top", ["F1"])).toBe("/news?c=F1&drivers=a,b#top");
    expect(withScope("/news?c=F2&x=1", ["F1", "F2", "F3"])).toBe("/news?x=1");
    expect(withScope("/drivers", ["F2", "F3"])).toBe("/drivers?c=F2,F3");
  });
});
