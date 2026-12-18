import { afterEach, describe, expect, it, vi } from "vitest";
import * as repo from "../../db/repositories/marketplace-repository";
import * as marketplace from "../marketplace";
import type { CatalogResolutionData } from "../marketplace";
import { syncBauDaLiliana } from "../baudaliliana-sync";
import {
  ACCEPTED_CONTRACT_ALTER,
  AIRSHIP_CRUISER_FOIL,
  AIRSHIP_CRUISER_NORMAL,
  bauPage,
  bauRow,
} from "./fixtures/baudaliliana";

const catalog: CatalogResolutionData = {
  allCatalogCards: [
    { slug: "accepted-contract", name: "Accepted Contract" },
    { slug: "airship-cruiser", name: "Airship Cruiser" },
  ],
  allCatalogEditions: [
    // Same collector number in the base set: must not win over the Alter printing.
    { id: "ed-doa-069", cardSlug: "accepted-contract", setPrefix: "DOA", collectorNumber: "069" },
    { id: "ed-doa-alter-069", cardSlug: "accepted-contract", setPrefix: "DOA Alter", collectorNumber: "069" },
    { id: "ed-alc-121", cardSlug: "airship-cruiser", setPrefix: "ALC", collectorNumber: "121" },
  ],
  cardByLowerName: new Map([
    ["accepted contract", { slug: "accepted-contract", name: "Accepted Contract" }],
    ["airship cruiser", { slug: "airship-cruiser", name: "Airship Cruiser" }],
  ]),
  cardByAlphaNum: new Map([
    ["acceptedcontract", { slug: "accepted-contract", name: "Accepted Contract" }],
    ["airshipcruiser", { slug: "airship-cruiser", name: "Airship Cruiser" }],
  ]),
};

const store = {
  id: "baudaliliana",
  platform: "baudaliliana",
  name: "Baú da Liliana",
  baseUrl: "https://www.baudaliliana.com.br",
  tcgId: "grand-archive",
  enabled: true,
};

function jsonResponse(body: string): Response {
  return { ok: true, status: 200, text: async () => body } as Response;
}

function mockRepository() {
  vi.spyOn(repo, "getMarketStoreById").mockResolvedValue(
    store as unknown as Awaited<ReturnType<typeof repo.getMarketStoreById>>
  );
  vi.spyOn(marketplace, "loadCatalogResolutionData").mockResolvedValue(catalog);
  return {
    upsert: vi.spyOn(repo, "upsertMarketCards").mockResolvedValue(),
    reconcile: vi.spyOn(repo, "reconcileStoreListings").mockResolvedValue(),
    count: vi.spyOn(repo, "updateStoreCount").mockResolvedValue(),
    fullScan: vi.spyOn(repo, "updateStoreFullScanAt").mockResolvedValue(),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("syncBauDaLiliana", () => {
  it("crawls every page, matches by printing, then upserts and reconciles", async () => {
    const spies = mockRepository();
    const unknownCard = bauRow({ slug: "ga-mystery-card-xyz", cardName: "Mystery Card", grandArchive: { setPrefix: "XYZ", collectorNumber: "001" } });
    const pages = [
      bauPage([ACCEPTED_CONTRACT_ALTER, AIRSHIP_CRUISER_NORMAL], { page: 1, total: 3, totalPages: 2 }),
      bauPage([AIRSHIP_CRUISER_FOIL, unknownCard], { page: 2, total: 3, totalPages: 2 }),
    ];
    const requested: string[] = [];
    const customFetch = vi.fn(async (url: string | URL | Request) => {
      requested.push(String(url));
      const page = Number(new URL(String(url)).searchParams.get("page"));
      return jsonResponse(pages[page - 1]);
    }) as unknown as typeof fetch;

    const stats = await syncBauDaLiliana({ customFetch });

    expect(requested).toHaveLength(2);
    expect(stats).toEqual({ totalSynced: 4, matchedCount: 3, unmatchedCount: 1, enrichedCount: 0 });

    const rows = spies.upsert.mock.calls[0][0];
    expect(rows.map((row) => [row.itemId, row.editionId, row.isFoil, row.quantity])).toEqual([
      ["ga-accepted-contract-doa-alter-normal", "ed-doa-alter-069", false, 8],
      ["ga-airship-cruiser-alc-normal", "ed-alc-121", false, 12],
      ["ga-airship-cruiser-alc-foil", "ed-alc-121", true, 1],
      ["ga-mystery-card-xyz-normal", null, false, 10],
    ]);
    expect(rows[0]).toMatchObject({
      id: "mkt-baudaliliana-ga-accepted-contract-doa-alter-normal",
      storeId: "baudaliliana",
      cardSlug: "accepted-contract",
      setPrefix: "DOA Alter",
      price: "R$ 0,77",
      priceNumeric: 0.77,
      vendorName: "Baú da Liliana",
      productUrl: "https://www.baudaliliana.com.br/grand-archive/cards/ga-accepted-contract-doa-alter",
    });
    expect(rows[3].setPrefix).toBe("XYZ");

    expect(spies.reconcile).toHaveBeenCalledWith(
      "baudaliliana",
      rows.map((row) => row.itemId),
      undefined
    );
    expect(spies.count).toHaveBeenCalledWith("baudaliliana", 3, expect.any(Date), undefined);
    expect(spies.fullScan).toHaveBeenCalled();
  });

  it("aborts without reconciling when a page keeps failing", async () => {
    const spies = mockRepository();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const customFetch = vi.fn(async (url: string | URL | Request) => {
      const page = Number(new URL(String(url)).searchParams.get("page"));
      if (page === 2) {
        return { ok: false, status: 500, text: async () => "boom" } as Response;
      }
      return jsonResponse(bauPage([AIRSHIP_CRUISER_NORMAL], { total: 2, totalPages: 2 }));
    }) as unknown as typeof fetch;

    await expect(syncBauDaLiliana({ customFetch })).rejects.toThrow();
    expect(spies.upsert).not.toHaveBeenCalled();
    expect(spies.reconcile).not.toHaveBeenCalled();
  });

  it("refuses to reconcile when the store reports cards but none parse", async () => {
    const spies = mockRepository();
    const customFetch = vi.fn(async () =>
      jsonResponse(JSON.stringify({ listings: [{ broken: true }], total: 651, page: 1, totalPages: 1 }))
    ) as unknown as typeof fetch;

    await expect(syncBauDaLiliana({ customFetch })).rejects.toThrow(/no listings parsed/);
    expect(spies.reconcile).not.toHaveBeenCalled();
  });

  it("fails when the store is not registered", async () => {
    vi.spyOn(repo, "getMarketStoreById").mockResolvedValue(undefined);
    await expect(syncBauDaLiliana({ customFetch: vi.fn() as unknown as typeof fetch })).rejects.toThrow(
      /not found/
    );
  });
});
