import { db } from "../index";
import { cardEditionFaces, cards, deckCards } from "../schema";
import { eq, inArray, sql } from "drizzle-orm";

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
 * a known face to that face's front card. Returns how many rows moved.
 */
export async function remapPlaceholderDeckCardsToFaces(
  database: CardFaceDatabase = db
): Promise<number> {
  const placeholders = await database
    .select({ placeholderSlug: cards.slug, frontSlug: cardEditionFaces.cardSlug })
    .from(cards)
    .innerJoin(cardEditionFaces, sql`lower(${cardEditionFaces.name}) = lower(${cards.name})`)
    .where(eq(cards.type, PLACEHOLDER_CARD_TYPE));

  let moved = 0;
  const seen = new Set<string>();
  for (const { placeholderSlug, frontSlug } of placeholders) {
    if (seen.has(placeholderSlug) || placeholderSlug === frontSlug) continue;
    seen.add(placeholderSlug);
    const rows = await database
      .update(deckCards)
      .set({ cardSlug: frontSlug, assignedEditionId: null })
      .where(eq(deckCards.cardSlug, placeholderSlug))
      .returning({ id: deckCards.id });
    moved += rows.length;
  }
  return moved;
}
