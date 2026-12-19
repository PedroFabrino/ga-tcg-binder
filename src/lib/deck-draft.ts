import { checkDeckRules, STANDARD_RULES, type DeckRuleReport, type DeckRuleZone } from "./deck-rules";

/** One card row in the deck editor's unsaved draft. */
export interface DraftCard {
  cardSlug: string;
  cardName: string;
  zone: DeckRuleZone;
  quantity: number;
  assignedEditionId?: string | null;
  type?: string | null;
  level?: number | null;
  element?: string | null;
  costReserve?: number | null;
  costMemory?: number | null;
  imageUrl?: string | null;
  backFace?: { name: string; imageUrl: string } | null;
}

export type DraftCardInfo = Omit<DraftCard, "zone" | "quantity">;

export interface DeckDraft {
  cards: DraftCard[];
  /** The deck's cardsVersion the draft started from; sent back on save. */
  baseVersion: number;
  dirty: boolean;
}

export type DeckDraftAction =
  | { type: "reset"; cards: DraftCard[]; baseVersion: number }
  | { type: "add"; card: DraftCardInfo; zone: DeckRuleZone; quantity: number }
  | { type: "adjust"; cardSlug: string; zone: DeckRuleZone; delta: number }
  | { type: "move"; cardSlug: string; from: DeckRuleZone; to: DeckRuleZone }
  | { type: "remove"; cardSlug: string; zone: DeckRuleZone }
  | { type: "rebase"; baseVersion: number };

export function draftKey(card: Pick<DraftCard, "zone" | "cardSlug">): string {
  return `${card.zone}:${card.cardSlug}`;
}

/** Copies of a card already in the Main Deck. */
function mainCopies(cards: DraftCard[], cardSlug: string): number {
  return cards
    .filter((c) => c.zone === "main" && c.cardSlug === cardSlug)
    .reduce((acc, c) => acc + c.quantity, 0);
}

/**
 * How many more copies of a card the zone can take without breaking a blocking
 * rule. Only the Main Deck is capped (4 copies); other zones only warn.
 */
export function roomFor(cards: DraftCard[], cardSlug: string, zone: DeckRuleZone): number {
  if (zone !== "main") return Number.POSITIVE_INFINITY;
  return Math.max(0, STANDARD_RULES.maxCopiesPerName - mainCopies(cards, cardSlug));
}

function addTo(cards: DraftCard[], card: DraftCardInfo, zone: DeckRuleZone, quantity: number): DraftCard[] {
  const allowed = Math.min(quantity, roomFor(cards, card.cardSlug, zone));
  if (allowed <= 0) return cards;
  const key = draftKey({ zone, cardSlug: card.cardSlug });
  if (cards.some((c) => draftKey(c) === key)) {
    return cards.map((c) => (draftKey(c) === key ? { ...c, quantity: c.quantity + allowed } : c));
  }
  return [...cards, { ...card, zone, quantity: allowed }];
}

function applyAction(draft: DeckDraft, action: Exclude<DeckDraftAction, { type: "reset" | "rebase" }>): DraftCard[] {
  const { cards } = draft;
  switch (action.type) {
    case "add":
      return addTo(cards, action.card, action.zone, action.quantity);
    case "adjust": {
      const key = draftKey(action);
      const row = cards.find((c) => draftKey(c) === key);
      if (!row) return cards;
      if (action.delta > 0) return addTo(cards, row, row.zone, action.delta);
      const quantity = row.quantity + action.delta;
      return quantity > 0
        ? cards.map((c) => (draftKey(c) === key ? { ...c, quantity } : c))
        : cards.filter((c) => draftKey(c) !== key);
    }
    case "move": {
      if (action.from === action.to) return cards;
      const key = draftKey({ zone: action.from, cardSlug: action.cardSlug });
      const row = cards.find((c) => draftKey(c) === key);
      if (!row) return cards;
      const rest = cards.filter((c) => draftKey(c) !== key);
      // A move the Main Deck cap would cut short keeps the card where it was.
      if (row.quantity > roomFor(rest, row.cardSlug, action.to)) return cards;
      return addTo(rest, row, action.to, row.quantity);
    }
    case "remove":
      return cards.filter((c) => draftKey(c) !== draftKey(action));
  }
}

export function deckDraftReducer(draft: DeckDraft, action: DeckDraftAction): DeckDraft {
  if (action.type === "reset") {
    return { cards: action.cards, baseVersion: action.baseVersion, dirty: false };
  }
  if (action.type === "rebase") {
    return { ...draft, baseVersion: action.baseVersion };
  }
  const cards = applyAction(draft, action);
  return cards === draft.cards ? draft : { ...draft, cards, dirty: true };
}

export function draftReport(cards: DraftCard[]): DeckRuleReport {
  return checkDeckRules(cards);
}

/** The draft as the save endpoint expects it. */
export function draftToSavePayload(draft: DeckDraft) {
  return {
    baseVersion: draft.baseVersion,
    cards: draft.cards.map((c) => ({
      cardSlug: c.cardSlug,
      zone: c.zone,
      quantity: c.quantity,
      assignedEditionId: c.assignedEditionId ?? null,
    })),
  };
}

/** Parses an optional leading quantity in a search, e.g. "3 Fireball" or "3x Fireball". */
export function parseQuantityPrefix(input: string): { quantity: number; query: string } {
  const match = input.match(/^\s*(\d{1,2})\s*[xX]?\s+(.*)$/);
  if (!match) return { quantity: 1, query: input.trim() };
  return { quantity: Math.max(1, Number.parseInt(match[1], 10)), query: match[2].trim() };
}

/** A deck card as the deck detail API returns it. */
export interface DeckDetailCard {
  cardSlug: string;
  cardName: string | null;
  quantity: number;
  assignedEditionId?: string | null;
  type?: string | null;
  level?: number | null;
  element?: string | null;
  costReserve?: number | null;
  costMemory?: number | null;
  imageUrl?: string | null;
  backFace?: { name: string; imageUrl: string } | null;
}

/** Turns the deck detail zones into the editor's starting cards. */
export function deckCardsToDraft(zones: Record<DeckRuleZone, DeckDetailCard[]>): DraftCard[] {
  return (Object.keys(zones) as DeckRuleZone[]).flatMap((zone) =>
    zones[zone].map((c) => ({
      cardSlug: c.cardSlug,
      cardName: c.cardName || c.cardSlug,
      zone,
      quantity: c.quantity,
      assignedEditionId: c.assignedEditionId ?? null,
      type: c.type ?? null,
      level: c.level ?? null,
      element: c.element ?? null,
      costReserve: c.costReserve ?? null,
      costMemory: c.costMemory ?? null,
      imageUrl: c.imageUrl ?? null,
      backFace: c.backFace ? { name: c.backFace.name, imageUrl: c.backFace.imageUrl } : null,
    }))
  );
}
