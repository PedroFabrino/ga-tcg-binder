import { describe, it, expect } from "vitest";
import { parseAddWantBody } from "../wantlist-schemas";

describe("parseAddWantBody", () => {
  it("defaults quantity to 1 and trims the slug", () => {
    expect(parseAddWantBody({ cardSlug: "  rend " })).toEqual({
      success: true,
      data: { cardSlug: "rend", quantity: 1 },
    });
  });

  it("accepts an explicit whole quantity", () => {
    expect(parseAddWantBody({ cardSlug: "rend", quantity: 4 })).toEqual({
      success: true,
      data: { cardSlug: "rend", quantity: 4 },
    });
  });

  it.each([
    [null],
    [[]],
    [{}],
    [{ cardSlug: "" }],
    [{ cardSlug: "rend", quantity: 0 }],
    [{ cardSlug: "rend", quantity: 100 }],
    [{ cardSlug: "rend", quantity: "2" }],
  ])("rejects %j", (raw) => {
    expect(parseAddWantBody(raw).success).toBe(false);
  });
});
