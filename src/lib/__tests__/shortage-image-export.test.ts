import { describe, expect, it } from "vitest";
import {
  chunkIntoGridPages,
  resolveExportImageSrc,
  selectAggregatedShortageExportCards,
  selectDeckShortageExportCards,
} from "../shortage-image-export";
import type { AggregatedShortageCard, CardShortageDetail } from "@/services/shortage";

function makeAggregatedCard(overrides: Partial<AggregatedShortageCard> = {}): AggregatedShortageCard {
  return {
    cardSlug: "fire-slash",
    cardName: "Fire Slash",
    element: "FIRE",
    class: "WARRIOR",
    type: "ACTION",
    rarity: 3,
    imageUrl: "https://api.gatcg.com/cards/images/doa_001.jpg",
    editions: [],
    deckRequirements: [],
    totalDemand: 4,
    peakDemand: 4,
    totalOwned: 0,
    dedicatedOwned: 0,
    sharedOwned: 0,
    peakMissing: 4,
    concurrentMissing: 4,
    quota: 4,
    missing: 4,
    watchlistItems: [],
    hasMarketStock: false,
    marketTotalStock: 0,
    marketLowestPrice: null,
    marketVendorName: null,
    marketVendorUrl: null,
    marketUrl: null,
    tcgPlayerPriceBrl: null,
    priceFairness: null,
    priceFairnessRatio: null,
    ...overrides,
  } as AggregatedShortageCard;
}

function makeDeckShortageItem(overrides: Partial<CardShortageDetail> = {}): CardShortageDetail {
  return {
    cardSlug: "fire-slash",
    cardName: "Fire Slash",
    zone: "main",
    imageUrl: "https://api.gatcg.com/cards/images/doa_001.jpg",
    requiredQuantity: 4,
    availableQuantity: 1,
    missingQuantity: 3,
    hardMissing: 2,
    sharedMissing: 1,
    isContended: true,
    contendingDeckNames: ["Other"],
    dedicatedCopiesOwned: 0,
    sharedCopiesOwned: 1,
    friendsWithIdle: [],
    hasMarketStock: false,
    marketTotalStock: 0,
    marketLowestPrice: null,
    marketVendorName: null,
    marketVendorUrl: null,
    marketUrl: null,
    tcgPlayerPriceBrl: null,
    priceFairness: null,
    priceFairnessRatio: null,
    ...overrides,
  } as CardShortageDetail;
}

describe("selectAggregatedShortageExportCards", () => {
  const cards: AggregatedShortageCard[] = [
    makeAggregatedCard({
      cardSlug: "comp-card",
      cardName: "Comp Card",
      deckRequirements: [
        // Same deckId across main + side should only count once
        { deckId: "d1", deckName: "Comp 1", quantity: 3, zone: "main", section: "competitive", hardMissing: 3, sharedMissing: 0 },
        { deckId: "d1", deckName: "Comp 1", quantity: 1, zone: "side", section: "competitive", hardMissing: 3, sharedMissing: 0 },
      ],
    }),
    makeAggregatedCard({
      cardSlug: "fun-shared-card",
      cardName: "Fun Shared Card",
      deckRequirements: [
        { deckId: "d2", deckName: "Fun 1", quantity: 4, zone: "main", section: "4fun", hardMissing: 1, sharedMissing: 2 },
      ],
    }),
    makeAggregatedCard({
      cardSlug: "fun-only-shared",
      cardName: "Fun Only Shared",
      deckRequirements: [
        { deckId: "d3", deckName: "Fun 2", quantity: 2, zone: "main", section: "4fun", hardMissing: 0, sharedMissing: 2 },
      ],
    }),
  ];

  it("includes all decks and both hard + shared shortages when scope=all and type=all", () => {
    const res = selectAggregatedShortageExportCards(cards, { deckScope: "all", shortageType: "all" });
    expect(res.map((c) => [c.cardSlug, c.missing])).toEqual([
      ["comp-card", 3],
      ["fun-shared-card", 3],
      ["fun-only-shared", 2],
    ]);
  });

  it("filters to hard shortages only when shortageType=hard", () => {
    const res = selectAggregatedShortageExportCards(cards, { deckScope: "all", shortageType: "hard" });
    expect(res.map((c) => [c.cardSlug, c.missing])).toEqual([
      ["comp-card", 3],
      ["fun-shared-card", 1],
    ]);
  });

  it("filters to competitive decks only when deckScope=competitive", () => {
    const res = selectAggregatedShortageExportCards(cards, { deckScope: "competitive", shortageType: "all" });
    expect(res.map((c) => [c.cardSlug, c.missing])).toEqual([
      ["comp-card", 3],
    ]);
  });
});

describe("selectDeckShortageExportCards", () => {
  const items: CardShortageDetail[] = [
    makeDeckShortageItem({ cardSlug: "a", cardName: "Alpha", zone: "main", missingQuantity: 3, hardMissing: 2, sharedMissing: 1 }),
    makeDeckShortageItem({ cardSlug: "a", cardName: "Alpha", zone: "side", missingQuantity: 3, hardMissing: 2, sharedMissing: 1 }),
    makeDeckShortageItem({ cardSlug: "b", cardName: "Beta", zone: "main", missingQuantity: 2, hardMissing: 0, sharedMissing: 2 }),
  ];

  it("deduplicates by cardSlug and returns total missing for shortageType=all", () => {
    const res = selectDeckShortageExportCards(items, { shortageType: "all" });
    expect(res.map((c) => [c.cardSlug, c.missing])).toEqual([
      ["a", 3],
      ["b", 2],
    ]);
  });

  it("returns only hardMissing when shortageType=hard", () => {
    const res = selectDeckShortageExportCards(items, { shortageType: "hard" });
    expect(res.map((c) => [c.cardSlug, c.missing])).toEqual([
      ["a", 2],
    ]);
  });
});

describe("chunkIntoGridPages & resolveExportImageSrc", () => {
  it("chunks into 4x4 (16-card) pages", () => {
    expect(chunkIntoGridPages([])).toEqual([]);
    const seventeen = Array.from({ length: 17 }, (_, i) => ({
      cardSlug: `c-${i}`,
      cardName: `Card ${i}`,
      missing: 1,
      imageUrl: null,
    }));
    const pages = chunkIntoGridPages(seventeen);
    expect(pages).toHaveLength(2);
    expect(pages[0]).toHaveLength(16);
    expect(pages[1]).toHaveLength(1);
  });

  it("proxies external image URLs and preserves local/data URLs", () => {
    expect(resolveExportImageSrc(null)).toBeNull();
    expect(resolveExportImageSrc("/cards/a.png")).toBe("/cards/a.png");
    expect(resolveExportImageSrc("data:image/png;base64,abc")).toBe("data:image/png;base64,abc");
    expect(resolveExportImageSrc("https://api.gatcg.com/cards/images/doa_001.jpg")).toBe(
      "/api/images/proxy?url=https%3A%2F%2Fapi.gatcg.com%2Fcards%2Fimages%2Fdoa_001.jpg"
    );
  });
});
