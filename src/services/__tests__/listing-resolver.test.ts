import { describe, expect, it } from "vitest";
import { findEditionByPrinting, resolveListing, type ResolutionCatalog } from "../listing-resolver";

const card = { slug: "accepted-contract", name: "Accepted Contract" };
const catalog: ResolutionCatalog = {
  allCatalogCards: [card],
  allCatalogEditions: [
    { id: "ed-doa", cardSlug: card.slug, setPrefix: "DOA", collectorNumber: "069" },
    { id: "ed-alter", cardSlug: card.slug, setPrefix: "DOA Alter", collectorNumber: "069" },
  ],
  cardByLowerName: new Map([["accepted contract", card]]),
  cardByAlphaNum: new Map([["acceptedcontract", card]]),
};

describe("listing-resolver printing match", () => {
  it("finds a Printing by set prefix and collector number, ignoring case and padding", () => {
    expect(findEditionByPrinting("doa alter", "69", catalog)?.id).toBe("ed-alter");
    expect(findEditionByPrinting("DOA", "", catalog)).toBeNull();
  });

  it("prefers the exact Printing over the first same-number edition when opted in", () => {
    const input = { name: "Accepted Contract", setPrefix: "DOA Alter", collectorNumber: "069" };
    expect(resolveListing(input, catalog).editionId).toBe("ed-doa");
    expect(resolveListing(input, catalog, { matchPrinting: true })).toEqual({
      cardSlug: card.slug,
      editionId: "ed-alter",
      setPrefix: "DOA Alter",
    });
  });

  it("falls back to name matching when the Printing is unknown", () => {
    const resolved = resolveListing(
      { name: "Accepted Contract", setPrefix: "NEW", collectorNumber: "069" },
      catalog,
      { matchPrinting: true }
    );
    expect(resolved.cardSlug).toBe(card.slug);
  });
});
