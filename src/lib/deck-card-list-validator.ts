import type { DeckRuleZone } from "./deck-rules";

export interface DeckCardListEntry {
  cardSlug: string;
  zone: DeckRuleZone;
  quantity: number;
  assignedEditionId?: string | null;
}

export interface DeckCardListInput {
  /** The deck's `cardsVersion` when the editor loaded it. */
  baseVersion: number;
  cards: DeckCardListEntry[];
}

export type ParseDeckCardListResult =
  | { success: true; data: DeckCardListInput }
  | { success: false; error: string };

const ZONES: readonly DeckRuleZone[] = ["main", "material", "side"];
const MAX_ENTRIES = 300;
const MAX_QUANTITY = 99;

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function parseEntry(raw: unknown, index: number): DeckCardListEntry | string {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return `Card at index ${index} must be an object`;
  }
  const it = raw as Record<string, unknown>;
  if (typeof it.cardSlug !== "string" || !it.cardSlug.trim()) {
    return `Card at index ${index} must have a non-empty 'cardSlug'`;
  }
  if (!ZONES.includes(it.zone as DeckRuleZone)) {
    return `Card at index ${index} has an invalid 'zone'`;
  }
  if (!isNonNegativeInteger(it.quantity) || it.quantity < 1 || it.quantity > MAX_QUANTITY) {
    return `Card at index ${index} must have a 'quantity' from 1 to ${MAX_QUANTITY}`;
  }
  const edition = it.assignedEditionId;
  if (edition !== undefined && edition !== null && typeof edition !== "string") {
    return `Card at index ${index} has an invalid 'assignedEditionId'`;
  }
  return {
    cardSlug: it.cardSlug.trim(),
    zone: it.zone as DeckRuleZone,
    quantity: it.quantity,
    assignedEditionId: edition ?? null,
  };
}

/** Validates a `PUT /api/decks/[id]/cards` body. */
export function parseDeckCardListRequest(input: unknown): ParseDeckCardListResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { success: false, error: "Request body must be a JSON object" };
  }
  const raw = input as Record<string, unknown>;
  if (!isNonNegativeInteger(raw.baseVersion)) {
    return { success: false, error: "Field 'baseVersion' must be a non-negative integer" };
  }
  if (!Array.isArray(raw.cards)) {
    return { success: false, error: "Field 'cards' must be an array" };
  }
  if (raw.cards.length > MAX_ENTRIES) {
    return { success: false, error: `Field 'cards' exceeds maximum allowed (${MAX_ENTRIES})` };
  }
  const cards: DeckCardListEntry[] = [];
  for (let i = 0; i < raw.cards.length; i++) {
    const entry = parseEntry(raw.cards[i], i);
    if (typeof entry === "string") return { success: false, error: entry };
    cards.push(entry);
  }
  return { success: true, data: { baseVersion: raw.baseVersion, cards } };
}
