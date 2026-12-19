import { db } from "../index";
import { cardEditionFaces, cardEditions, cards, collectionItems } from "../schema";
import { and, eq, inArray, or, sql } from "drizzle-orm";

export type CardSuggestDatabase = typeof db;
export type SuggestCardRow = typeof cards.$inferSelect;

/** Catalog cards by slug; unknown slugs are simply absent from the result. */
export async function queryCardsBySlugs(
  slugs: string[],
  database: CardSuggestDatabase = db
): Promise<SuggestCardRow[]> {
  if (slugs.length === 0) return [];
  return database.select().from(cards).where(inArray(cards.slug, slugs));
}

/**
 * Real catalog cards whose name, or a flip face's name, contains the query.
 * Names that start with the query come first, then alphabetical order.
 * Placeholder cards (type UNKNOWN) never appear.
 */
export async function searchCardSuggestions(
  query: string,
  limit: number,
  database: CardSuggestDatabase = db
): Promise<SuggestCardRow[]> {
  const clean = query.trim().toLowerCase();
  if (!clean) return [];
  const contains = `%${clean}%`;
  const prefix = `${clean}%`;
  const faceMatch = database
    .select({ slug: cardEditionFaces.cardSlug })
    .from(cardEditionFaces)
    .where(sql`lower(${cardEditionFaces.name}) LIKE ${contains}`);

  return database
    .select()
    .from(cards)
    .where(
      and(
        sql`${cards.type} <> 'UNKNOWN'`,
        or(sql`lower(${cards.name}) LIKE ${contains}`, inArray(cards.slug, faceMatch))
      )
    )
    .orderBy(
      sql`CASE WHEN lower(${cards.name}) LIKE ${prefix} THEN 0 ELSE 1 END`,
      cards.name
    )
    .limit(limit);
}

/** Total owned copies per card (all printings and finishes) for a user. */
export async function queryOwnedCopiesByCardSlugs(
  userId: string,
  slugs: string[],
  database: CardSuggestDatabase = db
): Promise<{ cardSlug: string; owned: number }[]> {
  if (slugs.length === 0) return [];
  return database
    .select({
      cardSlug: cardEditions.cardSlug,
      owned: sql<number>`coalesce(sum(${collectionItems.quantity}), 0)`,
    })
    .from(collectionItems)
    .innerJoin(cardEditions, eq(collectionItems.editionId, cardEditions.id))
    .where(and(eq(collectionItems.userId, userId), inArray(cardEditions.cardSlug, slugs)))
    .groupBy(cardEditions.cardSlug);
}
