import { describe, expect, it } from "vitest";
import { createTranslator } from "@ga/contracts";
import { deckSaveErrorMessage } from "../deck-save-error";

const t = createTranslator("en");

describe("deckSaveErrorMessage", () => {
  it("names unresolved cards", () => {
    expect(deckSaveErrorMessage({ code: "unresolvedCards", cardNames: ["Firebal", "Nope"] }, t, "fallback"))
      .toBe("These cards were not found in the catalog: Firebal, Nope");
  });

  it("explains the copy limit", () => {
    const body = {
      code: "ruleViolation",
      issues: [{ code: "mainCopyLimit", cardNames: ["Fireball"], actual: 5, limit: 4 }],
    };
    expect(deckSaveErrorMessage(body, t, "fallback"))
      .toBe("The Main Deck can have at most 4 copies of a card. Too many: Fireball");
  });

  it("falls back to the server message, then the default", () => {
    expect(deckSaveErrorMessage({ error: "Deck not found" }, t, "fallback")).toBe("Deck not found");
    expect(deckSaveErrorMessage(null, t, "fallback")).toBe("fallback");
  });
});
