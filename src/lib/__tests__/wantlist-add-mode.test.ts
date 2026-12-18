import { describe, it, expect } from "vitest";
import { isWantlistAddMode, wantTargetForChoice } from "../wantlist-add-mode";

describe("wantlist add mode", () => {
  it("recognises only the known modes", () => {
    expect(isWantlistAddMode("ask")).toBe(true);
    expect(isWantlistAddMode("printing_foil")).toBe(true);
    expect(isWantlistAddMode("foil")).toBe(false);
    expect(isWantlistAddMode(null)).toBe(false);
  });

  it("maps each choice to the wantlist entry to save", () => {
    expect(wantTargetForChoice("any", "ed-1")).toEqual({ editionId: null, foil: null });
    expect(wantTargetForChoice("printing_normal", "ed-1")).toEqual({ editionId: "ed-1", foil: false });
    expect(wantTargetForChoice("printing_foil", "ed-1")).toEqual({ editionId: "ed-1", foil: true });
  });
});
