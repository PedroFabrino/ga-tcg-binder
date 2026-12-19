import { NextResponse } from "next/server";
import {
  DeckNotFoundError,
  DeckRuleViolationError,
  DeckUnresolvedCardsError,
  DeckValidationError,
  DeckVersionConflictError,
} from "@/services/deck-errors";

/** Maps deck service errors to HTTP responses the deck UI can act on. */
export function deckErrorResponse(error: unknown, context: string): NextResponse {
  if (error instanceof DeckUnresolvedCardsError) {
    return NextResponse.json(
      { error: error.message, code: "unresolvedCards", cardNames: error.cardNames },
      { status: 422 }
    );
  }
  if (error instanceof DeckRuleViolationError) {
    return NextResponse.json(
      { error: error.message, code: "ruleViolation", issues: error.issues },
      { status: 422 }
    );
  }
  if (error instanceof DeckVersionConflictError) {
    return NextResponse.json(
      { error: error.message, code: "versionConflict", currentVersion: error.currentVersion },
      { status: 409 }
    );
  }
  if (error instanceof DeckValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof DeckNotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  console.error(`[${context}] Internal failure:`, error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}
