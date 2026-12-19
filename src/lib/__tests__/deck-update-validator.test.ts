import { describe, expect, it } from "vitest";
import { parseDeckUpdateRequest } from "../deck-update-validator";

describe("parseDeckUpdateRequest", () => {
  it("accepts the known string fields", () => {
    expect(parseDeckUpdateRequest({ name: "A", champion: "B", format: "standard", omnidexText: "4 Fireball" })).toEqual({
      success: true,
      data: { name: "A", champion: "B", format: "standard", omnidexText: "4 Fireball" },
    });
    expect(parseDeckUpdateRequest({})).toEqual({ success: true, data: {} });
  });

  it("rejects non-objects, unknown fields, wrong types and oversized text", () => {
    expect(parseDeckUpdateRequest(null).success).toBe(false);
    expect(parseDeckUpdateRequest([]).success).toBe(false);
    expect(parseDeckUpdateRequest({ cardUpdates: [] })).toEqual({ success: false, error: "Unknown field(s): cardUpdates" });
    expect(parseDeckUpdateRequest({ name: 3 })).toEqual({ success: false, error: "Field 'name' must be a string" });
    expect(parseDeckUpdateRequest({ name: "x".repeat(201) })).toEqual({ success: false, error: "Field 'name' is too long" });
  });
});
