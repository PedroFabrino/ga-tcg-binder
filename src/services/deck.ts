import {
  getUserDecks,
  getDeckCardsCountsByDeckIds,
  getDeckById,
  createDeckWithCards,
  updateDeck,
  deleteDeck,
  replaceDeckCards,
  getDeckCardsWithDetails,
  getEditionsForCardSlugs,
  getNextDeckPriority,
  updateDeckSectionAndPriorities,
  type DeckDatabase,
  type DeckCardInsert,
  type DeckInsert,
  type DeckRow,
} from "@/db/repositories/deck-repository";
import { queryFacesByEditionIds } from "@/db/repositories/card-face-repository";
import { buildBackFaceLookup } from "@/services/card-faces";
import { serializeOmnidexText, decodeHtmlEntities, fetchDeckFromUrl } from "@/services/omnidex";
import type { DeckRuleIssue } from "@/lib/deck-rules";
import type { DeckUpdateInput } from "@/lib/deck-update-validator";
import { resolveDeckList, type MissingCardFetcher } from "./deck-list-resolver";
import { DeckNotFoundError, DeckValidationError } from "./deck-errors";
import { type DeckSection, DEFAULT_DECK_SECTION, isCompetitive } from "@ga/contracts";

export {
  DeckNotFoundError,
  DeckRuleViolationError,
  DeckUnresolvedCardsError,
  DeckValidationError,
} from "./deck-errors";

export interface DeckSummary extends DeckRow {
  mainCount: number;
  materialCount: number;
  sideCount: number;
  totalCards: number;
}

export async function getUserDecksSummary(
  userId: string,
  database?: DeckDatabase
): Promise<DeckSummary[]> {
  const userDecks = await getUserDecks(userId, database);
  if (userDecks.length === 0) {
    return [];
  }

  const allCards = await getDeckCardsCountsByDeckIds(
    userDecks.map((d) => d.id),
    database
  );
  const cardsByDeck = new Map<string, typeof allCards>();
  for (const card of allCards) {
    const list = cardsByDeck.get(card.deckId);
    if (list) {
      list.push(card);
    } else {
      cardsByDeck.set(card.deckId, [card]);
    }
  }

  return userDecks.map((d) => {
    const deckCardsList = cardsByDeck.get(d.id) ?? [];

    const mainCount = deckCardsList
      .filter((c) => c.zone === "main")
      .reduce((sum, c) => sum + c.quantity, 0);
    const materialCount = deckCardsList
      .filter((c) => c.zone === "material")
      .reduce((sum, c) => sum + c.quantity, 0);
    const sideCount = deckCardsList
      .filter((c) => c.zone === "side")
      .reduce((sum, c) => sum + c.quantity, 0);

    return {
      ...d,
      mainCount,
      materialCount,
      sideCount,
      totalCards: mainCount + materialCount + sideCount,
    };
  });
}

export async function createDeckService(
  userId: string,
  data: {
    name: string;
    champion?: string;
    format?: string;
    section?: DeckSection;
    priority?: number;
    omnidexText?: string;
  },
  database?: DeckDatabase,
  fetchMissing?: MissingCardFetcher
): Promise<{ id: string; warnings: DeckRuleIssue[] }> {
  let name = decodeHtmlEntities(data.name?.trim() || "");
  let champion = decodeHtmlEntities(data.champion?.trim() || "");
  const format = data.format || "standard";
  const section: DeckSection = isCompetitive(data.section) ? "competitive" : DEFAULT_DECK_SECTION;
  let omnidexText = data.omnidexText ? decodeHtmlEntities(data.omnidexText.trim()) : undefined;

  if (omnidexText && (omnidexText.startsWith("http://") || omnidexText.startsWith("https://"))) {
    const fetched = await fetchDeckFromUrl(omnidexText);
    omnidexText = fetched.decklist;
    if (!name || name === "Imported Deck") {
      name = fetched.name || name || "Imported Deck";
    }
    if (!champion && fetched.champion) {
      champion = fetched.champion;
    }
  }

  if (!name) {
    throw new DeckValidationError("Deck name is required");
  }

  const priority = data.priority !== undefined
    ? data.priority
    : await getNextDeckPriority(userId, section, database);

  const deckId = `deck-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const resolved = omnidexText
    ? await resolveDeckList(deckId, omnidexText, database, fetchMissing)
    : null;
  const cardsToInsert: DeckCardInsert[] = resolved?.cards ?? [];

  await createDeckWithCards(
    {
      id: deckId,
      userId,
      name,
      champion,
      format,
      section,
      priority,
    },
    cardsToInsert,
    database
  );

  return { id: deckId, warnings: resolved?.report.warnings ?? [] };
}

export async function getDeckDetailService(
  deckId: string,
  database?: DeckDatabase
) {
  const deck = await getDeckById(deckId, database);
  if (!deck) return null;

  const cardsInDeck = await getDeckCardsWithDetails(deckId, database);

  const deckSlugs = Array.from(new Set(cardsInDeck.map((c) => c.cardSlug)));
  let deckEditions: { id: string; cardSlug: string; imageUrl: string }[] = [];
  if (deckSlugs.length > 0) {
    deckEditions = await getEditionsForCardSlugs(deckSlugs, database);
  }

  const backFaces = buildBackFaceLookup(
    await queryFacesByEditionIds(deckEditions.map((e) => e.id), database)
  );

  const cardsWithImages = cardsInDeck.map((c) => {
    const ed = c.assignedEditionId
      ? deckEditions.find((e) => e.id === c.assignedEditionId)
      : deckEditions.find((e) => e.cardSlug === c.cardSlug);
    return {
      ...c,
      imageUrl: ed?.imageUrl || null,
      backFace: ed ? backFaces.get(ed.id) ?? null : null,
    };
  });

  const material = cardsWithImages.filter((c) => c.zone === "material");
  const main = cardsWithImages.filter((c) => c.zone === "main");
  const side = cardsWithImages.filter((c) => c.zone === "side");

  const omnidexText = serializeOmnidexText({
    material: material.map((c) => ({ name: c.cardName || c.cardSlug, quantity: c.quantity })),
    main: main.map((c) => ({ name: c.cardName || c.cardSlug, quantity: c.quantity })),
    side: side.map((c) => ({ name: c.cardName || c.cardSlug, quantity: c.quantity })),
  });

  return {
    deck,
    cards: {
      material,
      main,
      side,
    },
    omnidexText,
  };
}

export async function updateDeckService(
  deckId: string,
  body: DeckUpdateInput,
  database?: DeckDatabase,
  fetchMissing?: MissingCardFetcher
): Promise<{ warnings: DeckRuleIssue[] }> {
  if (!await getDeckById(deckId, database)) {
    throw new DeckNotFoundError("Deck not found");
  }

  const { name, champion, format, omnidexText } = body;
  // Resolve the list before writing anything, so a rejected list changes nothing.
  const resolved = typeof omnidexText === "string"
    ? await resolveDeckList(deckId, omnidexText, database, fetchMissing)
    : null;

  const updateData: Partial<DeckInsert> = {};
  if (name) updateData.name = decodeHtmlEntities(name.trim());
  if (champion !== undefined) updateData.champion = decodeHtmlEntities(champion.trim());
  if (format) updateData.format = format;

  if (Object.keys(updateData).length > 0) {
    await updateDeck(deckId, updateData, database);
  }

  if (resolved) {
    await replaceDeckCards(deckId, resolved.cards, database);
  }
  return { warnings: resolved?.report.warnings ?? [] };
}

/** Returns the deck, or throws DeckNotFoundError unless it exists and belongs to the user. */
export async function assertDeckOwnedBy(
  userId: string,
  deckId: string,
  database?: DeckDatabase
): Promise<DeckRow> {
  const deck = await getDeckById(deckId, database);
  if (!deck || deck.userId !== userId) {
    throw new DeckNotFoundError("Deck not found");
  }
  return deck;
}

export async function updateDeckForUser(
  userId: string,
  deckId: string,
  body: DeckUpdateInput,
  database?: DeckDatabase
): Promise<{ warnings: DeckRuleIssue[] }> {
  await assertDeckOwnedBy(userId, deckId, database);
  return updateDeckService(deckId, body, database);
}

export async function deleteDeckForUser(
  userId: string,
  deckId: string,
  database?: DeckDatabase
): Promise<void> {
  await assertDeckOwnedBy(userId, deckId, database);
  await deleteDeck(deckId, database);
}

export async function reorderDecksService(
  userId: string,
  items: { id: string; section: DeckSection; priority: number }[],
  database?: DeckDatabase
): Promise<void> {
  if (!items || items.length === 0) {
    throw new DeckValidationError("Reorder items cannot be empty");
  }

  // Check for duplicate IDs in the request
  const ids = new Set<string>();
  for (const item of items) {
    if (ids.has(item.id)) {
      throw new DeckValidationError(`Duplicate deck id in reorder list: ${item.id}`);
    }
    ids.add(item.id);
  }

  try {
    await updateDeckSectionAndPriorities(userId, items, database);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("not found for user")) {
      throw new DeckNotFoundError(msg);
    }
    throw err;
  }
}
