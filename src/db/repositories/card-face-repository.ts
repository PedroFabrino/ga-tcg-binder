import { db } from "../index";
import { cardEditionFaces, cardEditions, cards, deckCards } from "../schema";
import { and, eq, inArray, sql } from "drizzle-orm";

export type CardFaceDatabase = typeof db;
export type CardEditionFaceRow = typeof cardEditionFaces.$inferSelect;
export type CardEditionFaceInsert = typeof cardEditionFaces.$inferInsert;

/** Catalog card type the deck importer gives a name it could not resolve. */
const PLACEHOLDER_CARD_TYPE = "UNKNOWN";

export async function upsertCardEditionFace(
  face: CardEditionFaceInsert,
  database: CardFaceDatabase = db
): Promise<void> {
  await database
    .insert(cardEditionFaces)
    .values(face)
    .onConflictDoUpdate({
      target: cardEditionFaces.id,
      set: {
        editionId: face.editionId,
        cardSlug: face.cardSlug,
        orientation: face.orientation,
        name: face.name,
        faceSlug: face.faceSlug ?? null,
        effect: face.effect ?? null,
        imageUrl: face.imageUrl,
      },
    });
}

export async function queryFacesByEditionIds(
  editionIds: string[],
  database: CardFaceDatabase = db
): Promise<CardEditionFaceRow[]> {
  if (editionIds.length === 0) return [];
  return database
    .select()
    .from(cardEditionFaces)
    .where(inArray(cardEditionFaces.editionId, editionIds));
}

/** Every back face with its front printing's picture, for the site-wide flip index. */
export async function queryAllFacesWithFront(database: CardFaceDatabase = db) {
  return database
    .select({
      editionId: cardEditionFaces.editionId,
      cardSlug: cardEditionFaces.cardSlug,
      name: cardEditionFaces.name,
      imageUrl: cardEditionFaces.imageUrl,
      frontImageUrl: cardEditions.imageUrl,
    })
    .from(cardEditionFaces)
    .innerJoin(cardEditions, eq(cardEditionFaces.editionId, cardEditions.id));
}

/**
 * Finds the catalog card whose printing has a face with this name, so a list
 * that names the back face ("Seiryuu, Azure Dragon") resolves to the front card.
 */
export async function findCardByFaceName(
  faceName: string,
  database: CardFaceDatabase = db
) {
  const clean = faceName.trim();
  if (!clean) return undefined;
  const [match] = await database
    .select({ card: cards })
    .from(cardEditionFaces)
    .innerJoin(cards, eq(cardEditionFaces.cardSlug, cards.slug))
    .where(sql`lower(${cardEditionFaces.name}) = lower(${clean})`)
    .limit(1);
  return match?.card;
}

/**
 * Re-points deck rows that reference an unresolved placeholder card named like
 * a known face to that face's front card. When the deck already lists the
 * front card in the same zone, the quantities merge into that row. Returns how
 * many placeholder rows were fixed.
 */
export async function remapPlaceholderDeckCardsToFaces(
  database: CardFaceDatabase = db
): Promise<number> {
  const placeholders = await database
    .select({ placeholderSlug: cards.slug, frontSlug: cardEditionFaces.cardSlug })
    .from(cards)
    .innerJoin(cardEditionFaces, sql`lower(${cardEditionFaces.name}) = lower(${cards.name})`)
    .where(eq(cards.type, PLACEHOLDER_CARD_TYPE));

  const frontByPlaceholder = new Map<string, string>();
  for (const { placeholderSlug, frontSlug } of placeholders) {
    if (placeholderSlug !== frontSlug && !frontByPlaceholder.has(placeholderSlug)) {
      frontByPlaceholder.set(placeholderSlug, frontSlug);
    }
  }
  if (frontByPlaceholder.size === 0) return 0;

  const rows = await database
    .select()
    .from(deckCards)
    .where(inArray(deckCards.cardSlug, [...frontByPlaceholder.keys()]));

  for (const row of rows) {
    const frontSlug = frontByPlaceholder.get(row.cardSlug)!;
    const [target] = await database
      .select()
      .from(deckCards)
      .where(and(eq(deckCards.deckId, row.deckId), eq(deckCards.zone, row.zone), eq(deckCards.cardSlug, frontSlug)))
      .limit(1);
    if (target) {
      await database.batch([
        database.update(deckCards).set({ quantity: target.quantity + row.quantity }).where(eq(deckCards.id, target.id)),
        database.delete(deckCards).where(eq(deckCards.id, row.id)),
      ]);
    } else {
      await database
        .update(deckCards)
        .set({ cardSlug: frontSlug, assignedEditionId: null })
        .where(eq(deckCards.id, row.id));
    }
  }
  return rows.length;
}
