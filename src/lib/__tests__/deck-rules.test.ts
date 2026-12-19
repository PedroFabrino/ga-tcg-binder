import { describe, expect, it } from "vitest";
import { checkDeckRules, sideboardPointsFor, type DeckRuleCard } from "../deck-rules";

function card(overrides: Partial<DeckRuleCard> & Pick<DeckRuleCard, "cardSlug" | "zone" | "quantity">): DeckRuleCard {
  return { cardName: overrides.cardSlug, type: "ACTION", level: null, ...overrides };
}

const champion = card({ cardSlug: "silvie", zone: "material", quantity: 1, type: "CHAMPION", level: 0 });

/** A legal 60-card Main Deck: 15 different cards x4. */
function legalMain(): DeckRuleCard[] {
  return Array.from({ length: 15 }, (_, i) => card({ cardSlug: `card-${i}`, zone: "main", quantity: 4 }));
}

describe("checkDeckRules", () => {
  it("passes a legal deck with no errors or warnings", () => {
    const report = checkDeckRules([champion, ...legalMain(), card({ cardSlug: "dispel", zone: "side", quantity: 3 })]);
    expect(report).toEqual({ errors: [], warnings: [], sideboardPoints: 3 });
  });

  it("blocks more than 4 copies of a card in the Main Deck", () => {
    const report = checkDeckRules([champion, ...legalMain(), card({ cardSlug: "card-0", zone: "main", quantity: 1, cardName: "Card Zero" })]);
    expect(report.errors).toEqual([{ code: "mainCopyLimit", cardNames: ["card-0"], actual: 5, limit: 4 }]);
  });

  it("warns, without blocking, when the Main Deck is under 60", () => {
    const report = checkDeckRules([champion, card({ cardSlug: "a", zone: "main", quantity: 4 })]);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([{ code: "mainBelowMinimum", cardNames: [], actual: 4, limit: 60 }]);
  });

  it("warns when Main plus Sideboard copies pass 4", () => {
    const report = checkDeckRules([champion, ...legalMain(), card({ cardSlug: "card-1", zone: "side", quantity: 1 })]);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([{ code: "mainPlusSideCopyLimit", cardNames: ["card-1"], actual: 5, limit: 4 }]);
  });

  it("checks the Material Deck size, duplicates and champion", () => {
    const material = Array.from({ length: 12 }, (_, i) => card({ cardSlug: `mat-${i}`, zone: "material", quantity: 1, type: "REGALIA" }));
    material.push(card({ cardSlug: "mat-0", zone: "material", quantity: 1, type: "REGALIA" }));
    const codes = checkDeckRules([...legalMain(), ...material]).warnings.map((w) => w.code);
    expect(codes).toEqual(["materialAboveMaximum", "materialDuplicate", "materialNoChampion"]);
  });

  it("counts Sideboard points: 3 for Champion and Regalia, 1 otherwise", () => {
    const side = [
      card({ cardSlug: "regalia", zone: "side", quantity: 3, type: "REGALIA" }),
      card({ cardSlug: "lv1", zone: "side", quantity: 2, type: "CHAMPION", level: 1 }),
      card({ cardSlug: "spell", zone: "side", quantity: 1 }),
    ];
    const report = checkDeckRules([champion, ...legalMain(), ...side]);
    expect(report.sideboardPoints).toBe(16);
    expect(report.warnings).toEqual([{ code: "sideAbovePointLimit", cardNames: [], actual: 16, limit: 15 }]);
  });

  it("warns above 15 Sideboard cards", () => {
    const side = Array.from({ length: 4 }, (_, i) => card({ cardSlug: `s-${i}`, zone: "side", quantity: 4 }));
    const codes = checkDeckRules([champion, ...legalMain(), ...side]).warnings.map((w) => w.code);
    expect(codes).toEqual(["sideAboveCardLimit", "sideAbovePointLimit"]);
  });
});

describe("sideboardPointsFor", () => {
  it("ignores type case", () => {
    expect(sideboardPointsFor({ type: "regalia", quantity: 2 })).toBe(6);
    expect(sideboardPointsFor({ type: null, quantity: 2 })).toBe(2);
  });
});
