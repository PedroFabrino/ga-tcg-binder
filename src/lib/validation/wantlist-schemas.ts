import type { ValidationResult } from "./sets-schemas";

export interface AddWantBody {
  cardSlug: string;
  quantity: number;
}

const MAX_WANT_QUANTITY = 99;

/**
 * Validates the `POST /api/wantlist` request body.
 * Requires a non-empty `cardSlug`; `quantity` defaults to 1 and must be a whole number from 1 to 99.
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

  return { success: true, data: { cardSlug: body.cardSlug.trim(), quantity } };
}
