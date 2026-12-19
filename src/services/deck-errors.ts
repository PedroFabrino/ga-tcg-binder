import type { DeckRuleIssue } from "@/lib/deck-rules";

export class DeckValidationError extends Error {}
export class DeckNotFoundError extends Error {}

/** A decklist names cards the catalog (and the official API) does not know. */
export class DeckUnresolvedCardsError extends DeckValidationError {
  constructor(readonly cardNames: string[]) {
    super(`Cards not found in the catalog: ${cardNames.join(", ")}`);
  }
}

/** A decklist breaks a rule that blocks saving (more than 4 copies in the Main Deck). */
export class DeckRuleViolationError extends DeckValidationError {
  constructor(readonly issues: DeckRuleIssue[]) {
    super(
      issues
        .map((i) => `${i.code}: ${i.cardNames.join(", ")} (${i.actual} > ${i.limit})`)
        .join("; ")
    );
  }
}

/** The deck's cards changed since the editor loaded them (another tab, the Advisor). */
export class DeckVersionConflictError extends Error {
  constructor(readonly currentVersion: number) {
    super("This deck was changed elsewhere since you opened it");
  }
}
