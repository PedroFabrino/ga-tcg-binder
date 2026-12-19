/** Fields a deck update may change; a new `omnidexText` replaces every card. */
export interface DeckUpdateInput {
  name?: string;
  champion?: string;
  format?: string;
  omnidexText?: string;
}

export type ParseDeckUpdateResult =
  | { success: true; data: DeckUpdateInput }
  | { success: false; error: string };

const STRING_FIELDS = ["name", "champion", "format", "omnidexText"] as const;
const MAX_FIELD_LENGTH: Record<(typeof STRING_FIELDS)[number], number> = {
  name: 200,
  champion: 200,
  format: 40,
  omnidexText: 50_000,
};

/** Validates a `PUT /api/decks/[id]` body: optional strings only, unknown keys rejected. */
export function parseDeckUpdateRequest(input: unknown): ParseDeckUpdateResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { success: false, error: "Request body must be a JSON object" };
  }
  const raw = input as Record<string, unknown>;

  const unknownKeys = Object.keys(raw).filter(
    (k) => !(STRING_FIELDS as readonly string[]).includes(k)
  );
  if (unknownKeys.length > 0) {
    return { success: false, error: `Unknown field(s): ${unknownKeys.join(", ")}` };
  }

  const data: DeckUpdateInput = {};
  for (const field of STRING_FIELDS) {
    const value = raw[field];
    if (value === undefined) continue;
    if (typeof value !== "string") {
      return { success: false, error: `Field '${field}' must be a string` };
    }
    if (value.length > MAX_FIELD_LENGTH[field]) {
      return { success: false, error: `Field '${field}' is too long` };
    }
    data[field] = value;
  }
  return { success: true, data };
}
