import type { ValidationResult } from "./sets-schemas";

export interface AddWantBody {
  cardSlug: string;
  quantity: number;
  /** Specific printing wanted; null means any printing. */
  editionId: string | null;
  /** Finish wanted; null means either finish. Only set together with editionId. */
  foil: boolean | null;
}

const MAX_WANT_QUANTITY = 99;

/**
 * Validates the `POST /api/wantlist` request body.
 * Requires a non-empty `cardSlug`; `quantity` defaults to 1 and must be a whole number from 1 to 99.
 * Omit `editionId` for an "any printing" want; a printing-specific want also needs a boolean `foil`.
 */
export function parseAddWantBody(raw: unknown): ValidationResult<AddWantBody> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { success: false, error: "Request body must be a JSON object" };
  }
  const body = raw as Record<string, unknown>;

  if (typeof body.cardSlug !== "string" || body.cardSlug.trim() === "") {
    return { success: false, error: "cardSlug must be a non-empty string" };
  }

  const quantity = body.quantity === undefined ? 1 : body.quantity;
  if (
    typeof quantity !== "number" ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_WANT_QUANTITY
  ) {
    return { success: false, error: `quantity must be a whole number from 1 to ${MAX_WANT_QUANTITY}` };
  }

  const editionId = body.editionId ?? null;
  if (editionId !== null && (typeof editionId !== "string" || editionId.trim() === "")) {
    return { success: false, error: "editionId must be a non-empty string when given" };
  }
  const rawFoil = body.foil ?? null;
  if (editionId === null && rawFoil !== null) {
    return { success: false, error: "foil can only be set together with editionId" };
  }
  if (editionId !== null && typeof rawFoil !== "boolean") {
    return { success: false, error: "foil must be a boolean when editionId is given" };
  }
  const foil = typeof rawFoil === "boolean" ? rawFoil : null;

  return {
    success: true,
    data: {
      cardSlug: body.cardSlug.trim(),
      quantity,
      editionId: editionId === null ? null : editionId.trim(),
      foil,
    },
  };
}
