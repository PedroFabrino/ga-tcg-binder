import { describe, expect, it, vi } from "vitest";
import {
  bauDaLilianaItemId,
  buildBauDaLilianaCatalogUrl,
  buildBauDaLilianaProductUrl,
  parseBauDaLilianaCatalogResponse,
  parseBauDaLilianaStockSummary,
} from "../baudaliliana-parser";
import { bauDaLilianaCrawlAdapter } from "../market-crawl-adapters";
import {
  ACCEPTED_CONTRACT_ALTER,
  AIRSHIP_CRUISER_FOIL,
  AIRSHIP_CRUISER_NORMAL,
  bauPage,
  bauRow,
} from "./fixtures/baudaliliana";

describe("baudaliliana-parser", () => {
  it("parses one listing per finish with the official set prefix", () => {
    const page = parseBauDaLilianaCatalogResponse(
      bauPage([ACCEPTED_CONTRACT_ALTER, AIRSHIP_CRUISER_NORMAL, AIRSHIP_CRUISER_FOIL], {
        total: 651,
        totalPages: 14,
      })
    );

    expect(page.total).toBe(651);
    expect(page.totalPages).toBe(14);
    expect(page.listings).toEqual([
      {
        slug: "ga-accepted-contract-doa-alter",
        finish: "normal",
        cardName: "Accepted Contract",
        setPrefix: "DOA Alter",
        collectorNumber: "069",
        quantity: 8,
        priceNumeric: 0.77,
        price: "R$ 0,77",
      },
      expect.objectContaining({ slug: "ga-airship-cruiser-alc", finish: "normal", quantity: 12, priceNumeric: 2.45 }),
      expect.objectContaining({ slug: "ga-airship-cruiser-alc", finish: "foil", quantity: 1, priceNumeric: 1.9 }),
    ]);
  });

  it("uses the discounted effective price when present", () => {
    const [listing] = parseBauDaLilianaCatalogResponse(
      bauPage([bauRow({ priceNormal: 2, effectivePriceNormal: 1.5, discountPctNormal: 25 })])
    ).listings;
    expect(listing.priceNumeric).toBe(1.5);
    expect(listing.price).toBe("R$ 1,50");
  });

  it("drops rows without stock for their finish or without identity", () => {
    const page = parseBauDaLilianaCatalogResponse(
      bauPage([bauRow({ qtyNormal: 0 }), bauRow({ slug: "" }), "junk", null])
    );
    expect(page.listings).toEqual([]);
  });

  it("returns an empty page for invalid JSON and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(parseBauDaLilianaCatalogResponse("<html>")).toEqual({
      listings: [],
      total: 0,
      page: 1,
      totalPages: 0,
    });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("sums the per-set stock summary into a count and fingerprint", () => {
    const summary = parseBauDaLilianaStockSummary(
      JSON.stringify({ bySet: { "Mortal Ambition": 134, "Alchemical Revolution": 142 } })
    );
    expect(summary).toEqual({
      count: 276,
      fingerprint: "Alchemical Revolution:142|Mortal Ambition:134",
    });
    expect(parseBauDaLilianaStockSummary("{}")).toBeNull();
  });

  it("builds stable URLs and item ids", () => {
    expect(buildBauDaLilianaCatalogUrl(3)).toBe(
      "https://www.baudaliliana.com.br/api/catalog?game=grand-archive&sort=name-asc&page=3&limit=48"
    );
    expect(buildBauDaLilianaProductUrl("ga-airship-cruiser-alc")).toBe(
      "https://www.baudaliliana.com.br/grand-archive/cards/ga-airship-cruiser-alc"
    );
    expect(bauDaLilianaItemId({ slug: "ga-airship-cruiser-alc", finish: "foil" })).toBe(
      "ga-airship-cruiser-alc-foil"
    );
  });

  it("maps listings to the normalized CrawledListing through the adapter", () => {
    const json = bauPage([AIRSHIP_CRUISER_FOIL], { total: 1, totalPages: 1 });
    expect(bauDaLilianaCrawlAdapter.platform).toBe("baudaliliana");
    expect(bauDaLilianaCrawlAdapter.parseTotalCount(json)).toBe(1);
    expect(bauDaLilianaCrawlAdapter.parseTotalPages(json)).toBe(1);
    expect(bauDaLilianaCrawlAdapter.parsePage(json)).toEqual([
      {
        itemId: "ga-airship-cruiser-alc-foil",
        rawName: "Airship Cruiser",
        cardName: "Airship Cruiser",
        setPrefix: "ALC",
        collectorNumber: "121",
        price: "R$ 1,90",
        priceBrl: 1.9,
        quantity: 1,
        isFoil: true,
        productUrl: "https://www.baudaliliana.com.br/grand-archive/cards/ga-airship-cruiser-alc",
      },
    ]);
  });
});
