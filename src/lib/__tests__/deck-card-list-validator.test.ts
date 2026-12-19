import { describe, expect, it } from "vitest";
import { parseDeckCardListRequest } from "../deck-card-list-validator";

describe("parseDeckCardListRequest", () => {
  it("accepts a valid list and trims slugs", () => {
    expect(parseDeckCardListRequest({
      baseVersion: 3,
      cards: [{ cardSlug: " fireball ", zone: "main", quantity: 4, assignedEditionId: "e1" }, { cardSlug: "dispel", zone: "side", quantity: 1 }],
    })).toEqual({
      success: true,
      data: {
        baseVersion: 3,
        cards: [
          { cardSlug: "fireball", zone: "main", quantity: 4, assignedEditionId: "e1" },
          { cardSlug: "dispel", zone: "side", quantity: 1, assignedEditionId: null },
        ],
      },
    });
  });

  it.each([
    [null, "Request body must be a JSON object"],
    [{ cards: [] }, "Field 'baseVersion' must be a non-negative integer"],
    [{ baseVersion: 0 }, "Field 'cards' must be an array"],
    [{ baseVersion: 0, cards: [{ cardSlug: "", zone: "main", quantity: 1 }] }, "Card at index 0 must have a non-empty 'cardSlug'"],
    [{ baseVersion: 0, cards: [{ cardSlug: "a", zone: "deck", quantity: 1 }] }, "Card at index 0 has an invalid 'zone'"],
    [{ baseVersion: 0, cards: [{ cardSlug: "a", zone: "main", quantity: 0 }] }, "Card at index 0 must have a 'quantity' from 1 to 99"],
    [{ baseVersion: 0, cards: [{ cardSlug: "a", zone: "main", quantity: 1.5 }] }, "Card at index 0 must have a 'quantity' from 1 to 99"],
  ])("rejects %j", (input, error) => {
    expect(parseDeckCardListRequest(input)).toEqual({ success: false, error });
  });
});
