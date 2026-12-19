export type DeckGroupMode = "none" | "type" | "element" | "cost";

export const DECK_GROUP_MODES: readonly DeckGroupMode[] = ["none", "type", "element", "cost"];

export interface GroupableCard {
  cardName: string | null;
  type?: string | null;
  element?: string | null;
  costReserve?: number | null;
  costMemory?: number | null;
}

export interface CardGroup<T> {
  /** Stable key; for type and element it is the game term itself (e.g. ACTION, FIRE). */
  key: string;
  cards: T[];
}

const NO_VALUE = "—";

function groupKey(card: GroupableCard, mode: DeckGroupMode): string {
  switch (mode) {
    case "type":
      return (card.type || NO_VALUE).toUpperCase();
    case "element":
      return (card.element || NO_VALUE).toUpperCase();
    case "cost": {
      const cost = card.costReserve ?? card.costMemory;
      return cost == null ? NO_VALUE : String(Math.min(6, Math.max(0, cost)));
    }
    case "none":
      return "all";
  }
}

function compareKeys(a: string, b: string, mode: DeckGroupMode): number {
  if (a === NO_VALUE) return 1;
  if (b === NO_VALUE) return -1;
  return mode === "cost" ? Number(a) - Number(b) : a.localeCompare(b);
}

/** Splits cards into display groups; cards keep their order inside a group. */
export function groupDeckCards<T extends GroupableCard>(cards: T[], mode: DeckGroupMode): CardGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const card of cards) {
    const key = groupKey(card, mode);
    const list = groups.get(key);
    if (list) list.push(card);
    else groups.set(key, [card]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => compareKeys(a, b, mode))
    .map(([key, list]) => ({ key, cards: list }));
}

export function isDeckGroupMode(value: unknown): value is DeckGroupMode {
  return typeof value === "string" && (DECK_GROUP_MODES as readonly string[]).includes(value);
}
