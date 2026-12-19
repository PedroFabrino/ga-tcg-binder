import { replaceDeckCards, type DeckDatabase } from "@/db/repositories/deck-repository";
import { queryCardsBySlugs } from "@/db/repositories/card-suggest-repository";
import type { DeckRuleIssue } from "@/lib/deck-rules";
import type { DeckCardListInput } from "@/lib/deck-card-list-validator";
import { assertDeckOwnedBy } from "./deck";
import { buildCheckedDeckCards } from "./deck-list-resolver";
import { DeckUnresolvedCardsError, DeckVersionConflictError } from "./deck-errors";

export interface DeckCardListSaveResult {
  cardsVersion: number;
  warnings: DeckRuleIssue[];
}

/**
 * Replaces a deck's whole card list with what the editor sends. Rejects the
 * save when the deck changed since the editor loaded it, when a slug is not a
 * catalog card, or when a blocking deck rule is broken.
 */
export async function saveDeckCardListForUser(
  userId: string,
  deckId: string,
  input: DeckCardListInput,
  database?: DeckDatabase
): Promise<DeckCardListSaveResult> {
  const deck = await assertDeckOwnedBy(userId, deckId, database);
  if (deck.cardsVersion !== input.baseVersion) {
    throw new DeckVersionConflictError(deck.cardsVersion);
  }

  const slugs = [...new Set(input.cards.map((c) => c.cardSlug))];
  const catalog = new Map((await queryCardsBySlugs(slugs, database)).map((c) => [c.slug, c]));
  const unknown = slugs.filter((slug) => !catalog.has(slug));
  if (unknown.length > 0) {
    throw new DeckUnresolvedCardsError(unknown);
  }

  const resolved = buildCheckedDeckCards(
    deckId,
    input.cards.map((entry) => {
      const card = catalog.get(entry.cardSlug)!;
      return { ...entry, cardName: card.name, type: card.type, level: card.level };
    })
  );
  await replaceDeckCards(deckId, resolved.cards, database);
  return { cardsVersion: deck.cardsVersion + 1, warnings: resolved.report.warnings };
}
