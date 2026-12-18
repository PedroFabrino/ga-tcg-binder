import { upsertPersonalWant } from "../db/repositories/personal-wants-repository";

export interface AddCatalogWantInput {
  cardSlug: string;
  quantity: number;
  /** null = any printing (card-level, like the Discord `/want` command). */
  editionId: string | null;
  /** null = either finish. */
  foil: boolean | null;
}

export type AddCatalogWantResult =
  | {
      success: true;
      cardSlug: string;
      cardName: string;
      editionId: string | null;
      foil: boolean | null;
      desiredQuantity: number;
    }
  | { success: false; reason: "CARD_NOT_FOUND" };

/**
 * Adds copies of a catalog card to a collector's personal wantlist, either for any
 * printing or for one printing and finish. Repeated adds of the same choice
 * increment one row.
 */
export async function addCatalogWant(
  collectorId: string,
  input: AddCatalogWantInput,
  database?: Parameters<typeof upsertPersonalWant>[1]
): Promise<AddCatalogWantResult> {
  const result = await upsertPersonalWant(
    {
      collectorId,
      cardSlug: input.cardSlug,
      editionId: input.editionId,
      desiredQuantity: input.quantity,
      foil: input.editionId ? input.foil : null,
      source: "manual",
    },
    database
  );
  if (!result.success) {
    return { success: false, reason: "CARD_NOT_FOUND" };
  }
  return {
    success: true,
    cardSlug: result.item.cardSlug,
    cardName: result.item.cardName,
    editionId: result.item.editionId,
    foil: result.item.foil,
    desiredQuantity: result.item.desiredQuantity,
  };
}
