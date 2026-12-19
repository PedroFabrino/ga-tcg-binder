/**
 * Grand Archive Standard Constructed deck rules, shared by the deck editor and
 * the deck API. Source: https://rules.gatcg.com/general-rules/general-rules-format-conventions
 *
 * Only `mainCopyLimit` blocks a save; every other rule is a warning so a deck
 * under construction can always be stored.
 */

export type DeckRuleZone = "main" | "material" | "side";

export interface DeckRuleCard {
  cardSlug: string;
  cardName: string;
  zone: DeckRuleZone;
  quantity: number;
  /** Catalog card type, e.g. CHAMPION, REGALIA, ACTION. */
  type?: string | null;
  level?: number | null;
}

export type DeckRuleCode =
  | "mainCopyLimit"
  | "mainBelowMinimum"
  | "mainPlusSideCopyLimit"
  | "materialAboveMaximum"
  | "materialDuplicate"
  | "materialNoChampion"
  | "sideAboveCardLimit"
  | "sideAbovePointLimit";

export interface DeckRuleIssue {
  code: DeckRuleCode;
  /** Card names the issue is about, when it is about specific cards. */
  cardNames: string[];
  /** The count that broke the rule (cards, copies or points). */
  actual: number;
  limit: number;
}

export interface DeckRuleReport {
  errors: DeckRuleIssue[];
  warnings: DeckRuleIssue[];
  sideboardPoints: number;
}

export const STANDARD_RULES = {
  mainMinimum: 60,
  maxCopiesPerName: 4,
  materialMaximum: 12,
  materialCopiesPerName: 1,
  sideboardMaxCards: 15,
  sideboardMaxPoints: 15,
} as const;

/** Champion and Regalia cards cost 3 Sideboard points; Main Deck cards cost 1. */
const THREE_POINT_TYPES = new Set(["CHAMPION", "REGALIA"]);

export function sideboardPointsFor(card: Pick<DeckRuleCard, "type" | "quantity">): number {
  const perCopy = THREE_POINT_TYPES.has((card.type || "").toUpperCase()) ? 3 : 1;
  return perCopy * card.quantity;
}

function sum(cards: DeckRuleCard[], value: (c: DeckRuleCard) => number): number {
  return cards.reduce((acc, c) => acc + value(c), 0);
}

function copiesByCard(cards: DeckRuleCard[]): Map<string, { name: string; copies: number }> {
  const bySlug = new Map<string, { name: string; copies: number }>();
  for (const card of cards) {
    const entry = bySlug.get(card.cardSlug) ?? { name: card.cardName, copies: 0 };
    entry.copies += card.quantity;
    bySlug.set(card.cardSlug, entry);
  }
  return bySlug;
}

function overLimit(cards: DeckRuleCard[], limit: number): { names: string[]; worst: number } {
  const over = [...copiesByCard(cards).values()].filter((e) => e.copies > limit);
  return { names: over.map((e) => e.name), worst: Math.max(0, ...over.map((e) => e.copies)) };
}

/** Checks a decklist against Standard Constructed rules. */
export function checkDeckRules(cards: DeckRuleCard[]): DeckRuleReport {
  const main = cards.filter((c) => c.zone === "main");
  const material = cards.filter((c) => c.zone === "material");
  const side = cards.filter((c) => c.zone === "side");
  const errors: DeckRuleIssue[] = [];
  const warnings: DeckRuleIssue[] = [];
  const rules = STANDARD_RULES;

  const mainOver = overLimit(main, rules.maxCopiesPerName);
  if (mainOver.names.length > 0) {
    errors.push({ code: "mainCopyLimit", cardNames: mainOver.names, actual: mainOver.worst, limit: rules.maxCopiesPerName });
  }

  const mainCount = sum(main, (c) => c.quantity);
  if (mainCount < rules.mainMinimum) {
    warnings.push({ code: "mainBelowMinimum", cardNames: [], actual: mainCount, limit: rules.mainMinimum });
  }

  const combinedOver = overLimit([...main, ...side], rules.maxCopiesPerName);
  const combinedOnly = combinedOver.names.filter((n) => !mainOver.names.includes(n));
  if (combinedOnly.length > 0) {
    warnings.push({ code: "mainPlusSideCopyLimit", cardNames: combinedOnly, actual: combinedOver.worst, limit: rules.maxCopiesPerName });
  }

  const materialCount = sum(material, (c) => c.quantity);
  if (materialCount > rules.materialMaximum) {
    warnings.push({ code: "materialAboveMaximum", cardNames: [], actual: materialCount, limit: rules.materialMaximum });
  }

  const materialOver = overLimit(material, rules.materialCopiesPerName);
  if (materialOver.names.length > 0) {
    warnings.push({ code: "materialDuplicate", cardNames: materialOver.names, actual: materialOver.worst, limit: rules.materialCopiesPerName });
  }

  const hasChampion = material.some((c) => (c.type || "").toUpperCase() === "CHAMPION" && c.level === 0);
  if (material.length > 0 && !hasChampion) {
    warnings.push({ code: "materialNoChampion", cardNames: [], actual: 0, limit: 1 });
  }

  const sideCount = sum(side, (c) => c.quantity);
  if (sideCount > rules.sideboardMaxCards) {
    warnings.push({ code: "sideAboveCardLimit", cardNames: [], actual: sideCount, limit: rules.sideboardMaxCards });
  }

  const sideboardPoints = sum(side, sideboardPointsFor);
  if (sideboardPoints > rules.sideboardMaxPoints) {
    warnings.push({ code: "sideAbovePointLimit", cardNames: [], actual: sideboardPoints, limit: rules.sideboardMaxPoints });
  }

  return { errors, warnings, sideboardPoints };
}
