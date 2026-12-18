import { upsertPersonalWant } from "../db/repositories/personal-wants-repository";

export type AddCatalogWantResult =
  | { success: true; cardSlug: string; cardName: string; desiredQuantity: number }
  | { success: false; reason: "CARD_NOT_FOUND" };

/**
 * Adds copies of a catalog card to a collector's personal wantlist.
 * The want is card-level (any printing, any finish), matching how the
 * Discord `/want` command records wants, so repeated adds increment one row.
 */
export async function addCatalogWant(
  collectorId: string,
  cardSlug: string,
  quantity: number,
  database?: Parameters<typeof upsertPersonalWant>[1]
): Promise<AddCatalogWantResult> {
  const result = await upsertPersonalWant(
    { collectorId, cardSlug, desiredQuantity: quantity, foil: null, source: "manual" },
    database
  );
  if (!result.success) {
    return { success: false, reason: "CARD_NOT_FOUND" };
  }
  return {
    success: true,
    cardSlug: result.item.cardSlug,
    cardName: result.item.cardName,
    desiredQuantity: result.item.desiredQuantity,
  };
}
