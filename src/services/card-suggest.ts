import { queryEditionsByCardSlugs } from "@/db/repositories/catalog-repository";
import { queryFacesByEditionIds } from "@/db/repositories/card-face-repository";
import {
  queryOwnedCopiesByCardSlugs,
  searchCardSuggestions,
  type CardSuggestDatabase,
} from "@/db/repositories/card-suggest-repository";
import { buildBackFaceLookup, type CardBackFace } from "./card-faces";

export interface CardSuggestion {
  slug: string;
  name: string;
  element: string;
  type: string;
  costReserve: number | null;
  costMemory: number | null;
  level: number | null;
  imageUrl: string | null;
  backFace: CardBackFace | null;
  owned: number;
}

export const MIN_SUGGEST_QUERY_LENGTH = 2;
export const MAX_SUGGEST_LIMIT = 25;

/**
 * Autocomplete for the deck editor: catalog cards matching a name or flip-face
 * name, with a picture and how many copies the user owns. Local catalog only;
 * it never calls the official API.
 */
export async function suggestCards(
  query: string,
  userId: string | null,
  limit = 10,
  database?: CardSuggestDatabase
): Promise<CardSuggestion[]> {
  if (query.trim().length < MIN_SUGGEST_QUERY_LENGTH) return [];
  const cappedLimit = Math.min(Math.max(1, limit), MAX_SUGGEST_LIMIT);
  const matches = await searchCardSuggestions(query, cappedLimit, database);
  if (matches.length === 0) return [];

  const slugs = matches.map((c) => c.slug);
  const editions = await queryEditionsByCardSlugs(slugs, undefined, database);
  const firstEditionBySlug = new Map<string, (typeof editions)[number]>();
  for (const edition of editions) {
    if (!firstEditionBySlug.has(edition.cardSlug)) firstEditionBySlug.set(edition.cardSlug, edition);
  }
  const backFaces = buildBackFaceLookup(
    await queryFacesByEditionIds([...firstEditionBySlug.values()].map((e) => e.id), database)
  );
  const owned = new Map(
    userId
      ? (await queryOwnedCopiesByCardSlugs(userId, slugs, database)).map((o) => [o.cardSlug, Number(o.owned)])
      : []
  );

  return matches.map((card) => {
    const edition = firstEditionBySlug.get(card.slug);
    return {
      slug: card.slug,
      name: card.name,
      element: card.element,
      type: card.type,
      costReserve: card.costReserve,
      costMemory: card.costMemory,
      level: card.level,
      imageUrl: edition?.imageUrl || null,
      backFace: edition ? backFaces.get(edition.id) ?? null : null,
      owned: owned.get(card.slug) ?? 0,
    };
  });
}
