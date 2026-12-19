import { describe, expect, it, vi } from "vitest";
import { deckErrorResponse } from "../deck-error-response";
import {
  DeckNotFoundError,
  DeckRuleViolationError,
  DeckUnresolvedCardsError,
  DeckValidationError,
  DeckVersionConflictError,
} from "@/services/deck-errors";

async function statusAndBody(error: unknown) {
  const res = deckErrorResponse(error, "test");
  return [res.status, await res.json()];
}

describe("deckErrorResponse", () => {
  it("maps each deck error to a status and a code the UI can read", async () => {
    expect(await statusAndBody(new DeckUnresolvedCardsError(["Firebal"])))
      .toEqual([422, expect.objectContaining({ code: "unresolvedCards", cardNames: ["Firebal"] })]);
    const issue = { code: "mainCopyLimit" as const, cardNames: ["Fireball"], actual: 5, limit: 4 };
    expect(await statusAndBody(new DeckRuleViolationError([issue])))
      .toEqual([422, expect.objectContaining({ code: "ruleViolation", issues: [issue] })]);
    expect(await statusAndBody(new DeckVersionConflictError(7)))
      .toEqual([409, expect.objectContaining({ code: "versionConflict", currentVersion: 7 })]);
    expect((await statusAndBody(new DeckValidationError("bad")))[0]).toBe(400);
    expect((await statusAndBody(new DeckNotFoundError("gone")))[0]).toBe(404);
  });

  it("hides unexpected errors behind a 500 and logs them", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await statusAndBody(new Error("db exploded"))).toEqual([500, { error: "Internal server error" }]);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
