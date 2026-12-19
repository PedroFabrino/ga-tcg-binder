import type { DeckCardInsert, DeckDatabase } from "@/db/repositories/deck-repository";
import { findCardByNameCaseInsensitive } from "@/db/repositories/collection-repository";
import { findCardByFaceName } from "@/db/repositories/card-face-repository";
import { parseOmnidexText, decodeHtmlEntities, fetchDeckFromUrl } from "@/services/omnidex";
import { syncSingleCardFromApi } from "@/services/catalog-sync";
import { checkDeckRules, type DeckRuleCard, type DeckRuleReport, type DeckRuleZone } from "@/lib/deck-rules";
import { DeckRuleViolationError, DeckUnresolvedCardsError } from "./deck-errors";

type CatalogCard = NonNullable<Awaited<ReturnType<typeof findCardByNameCaseInsensitive>>>;

export interface ResolvedDeckList {
  cards: DeckCardInsert[];
  report: DeckRuleReport;
}

/** Fetches a card the local catalog lacks from the official API; replaceable in tests. */
export type MissingCardFetcher = (name: string, database?: DeckDatabase) => Promise<unknown>;

const ZONES: DeckRuleZone[] = ["material", "main", "side"];

async function findLocalCard(name: string, database?: DeckDatabase): Promise<CatalogCard | undefined> {
  return (
    (await findCardByNameCaseInsensitive(name, database)) ??
    (await findCardByFaceName(name, database))
  );
}

async function resolveCard(
  name: string,
  fetchMissing: MissingCardFetcher,
  database?: DeckDatabase
): Promise<CatalogCard | undefined> {
  const local = await findLocalCard(name, database);
  if (local) return local;
  await fetchMissing(name, database);
  // The API search is fuzzy, so only an exact name or face match counts.
  return findLocalCard(name, database);
}

/**
 * Parses an Omnidex list (or a deck URL), resolves every line to a catalog
 * card, merges repeated lines, and checks the result against the deck rules.
 * Throws when a name cannot be resolved or a blocking rule is broken.
 */
export async function resolveDeckList(
  deckId: string,
  omnidexText: string,
  database?: DeckDatabase,
  fetchMissing: MissingCardFetcher = syncSingleCardFromApi
): Promise<ResolvedDeckList> {
  let rawText = omnidexText.trim();
  if (rawText.startsWith("http://") || rawText.startsWith("https://")) {
    rawText = (await fetchDeckFromUrl(rawText)).decklist;
  }
  const parsed = parseOmnidexText(decodeHtmlEntities(rawText));

  const entries: DeckRuleCard[] = [];
  const unresolved: string[] = [];
  for (const zone of ZONES) {
    for (const item of parsed[zone]) {
      const card = await resolveCard(item.name, fetchMissing, database);
      if (!card) {
        if (!unresolved.includes(item.name)) unresolved.push(item.name);
        continue;
      }
      entries.push({
        cardSlug: card.slug,
        cardName: card.name,
        zone,
        quantity: item.quantity,
        type: card.type,
        level: card.level,
      });
    }
  }

  if (unresolved.length > 0) {
    throw new DeckUnresolvedCardsError(unresolved);
  }

  return buildCheckedDeckCards(deckId, entries);
}

/**
 * Merges entries for the same card and zone, checks the deck rules, and turns
 * the result into deck rows. Throws DeckRuleViolationError on a blocking rule.
 */
export function buildCheckedDeckCards(
  deckId: string,
  entries: (DeckRuleCard & { assignedEditionId?: string | null })[]
): ResolvedDeckList {
  const merged = new Map<string, DeckRuleCard & { assignedEditionId?: string | null }>();
  for (const entry of entries) {
    const key = `${entry.zone}:${entry.cardSlug}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += entry.quantity;
      existing.assignedEditionId ??= entry.assignedEditionId;
    } else {
      merged.set(key, { ...entry });
    }
  }

  const ruleCards = [...merged.values()].filter((c) => c.quantity > 0);
  const report = checkDeckRules(ruleCards);
  if (report.errors.length > 0) {
    throw new DeckRuleViolationError(report.errors);
  }

  return {
    report,
    cards: ruleCards.map((c, i) => ({
      id: `dc-${deckId}-${i + 1}`,
      deckId,
      cardSlug: c.cardSlug,
      zone: c.zone,
      quantity: c.quantity,
      assignedEditionId: c.assignedEditionId ?? null,
    })),
  };
}
