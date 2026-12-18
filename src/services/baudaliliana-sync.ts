/**
 * Baú da Liliana market sync (ADR 0033).
 *
 * Crawls the store's in-stock Grand Archive catalog API through the shared
 * Market Crawl adapter, resolves each Listing to a Printing by official set
 * prefix + collector number, then runs the same per-store lifecycle as the
 * other Marketplace Stores: upsert, reconcile vanished stock, record the count
 * and full-scan time. Notifications are written by the Market Sync runner.
 */

import {
  getMarketStoreById,
  reconcileStoreListings,
  updateStoreCount,
  updateStoreFullScanAt,
  upsertMarketCards,
  type InsertMarketCard,
  type MarketplaceDatabase,
} from "../db/repositories/marketplace-repository";
import { loadCatalogResolutionData, type CatalogResolutionData } from "./marketplace";
import { resolveListing, type ListingIdentity } from "./listing-resolver";
import { fetchWithRetry } from "./market-request-helper";
import type { CrawledListing } from "./market-crawl";
import { bauDaLilianaCrawlAdapter } from "./market-crawl-adapters";
import {
  BAU_DA_LILIANA_BASE_URL,
  buildBauDaLilianaCatalogUrl,
} from "./baudaliliana-parser";

export interface BauDaLilianaSyncOptions {
  storeId?: string;
  database?: MarketplaceDatabase;
  customFetch?: typeof fetch;
}

export interface BauDaLilianaSyncStats {
  totalSynced: number;
  matchedCount: number;
  unmatchedCount: number;
  enrichedCount: number;
}

/** Hard stop so a misbehaving `totalPages` can never loop the crawler. */
const MAX_SAFE_PAGES = 60;

const JSON_HEADERS: Record<string, string> = {
  Accept: "application/json",
  "Sec-Fetch-Dest": "empty",
  "Sec-Fetch-Mode": "cors",
  "Sec-Fetch-Site": "same-origin",
};

export function resolveBauDaLilianaListing(
  listing: CrawledListing,
  catalog: CatalogResolutionData
): ListingIdentity {
  return resolveListing(
    {
      name: listing.cardName,
      setPrefix: listing.setPrefix,
      collectorNumber: listing.collectorNumber,
    },
    catalog,
    { matchPrinting: true }
  );
}

/**
 * Fetches every catalog page. A page that still fails after the transport's
 * retries aborts the sync, so a partial crawl never reconciles real stock to 0.
 */
async function crawlCatalog(
  storeId: string,
  baseUrl: string,
  customFetch?: typeof fetch
): Promise<{ listings: CrawledListing[]; totalCount: number }> {
  const adapter = bauDaLilianaCrawlAdapter;
  const fetchPage = (page: number) =>
    fetchWithRetry(buildBauDaLilianaCatalogUrl(page, baseUrl), {
      storeId,
      customFetch,
      headers: JSON_HEADERS,
      solveCloudflare: false,
    });

  const firstPage = await fetchPage(1);
  const totalCount = adapter.parseTotalCount(firstPage);
  const totalPages = Math.min(
    Math.max(adapter.parseTotalPages(firstPage), 1),
    MAX_SAFE_PAGES
  );
  const listings = adapter.parsePage(firstPage);

  for (let page = 2; page <= totalPages; page += 1) {
    if (!customFetch) {
      await new Promise<void>((resolve) => setTimeout(resolve, adapter.pageDelayMs));
    }
    listings.push(...adapter.parsePage(await fetchPage(page)));
  }

  return { listings, totalCount };
}

function toMarketCard(
  listing: CrawledListing,
  identity: ListingIdentity,
  store: { id: string; name: string; baseUrl: string | null }
): InsertMarketCard {
  return {
    id: `mkt-${store.id}-${listing.itemId}`,
    storeId: store.id,
    cardSlug: identity.cardSlug,
    editionId: identity.editionId,
    rawName: listing.rawName,
    cardName: listing.cardName,
    setPrefix: identity.editionId ? identity.setPrefix : listing.setPrefix || "UNKNOWN",
    quantity: listing.quantity,
    price: listing.price,
    priceNumeric: listing.priceBrl,
    quality: "NM",
    isFoil: listing.isFoil,
    itemId: listing.itemId,
    productUrl: listing.productUrl,
    vendorName: store.name,
    vendorUrl: store.baseUrl,
  };
}

export async function syncBauDaLiliana(
  options: BauDaLilianaSyncOptions = {}
): Promise<BauDaLilianaSyncStats> {
  const storeId = options.storeId ?? "baudaliliana";
  const database = options.database;
  const store = await getMarketStoreById(storeId, database);
  if (!store) {
    throw new Error(`Store "${storeId}" not found in market_stores.`);
  }

  const baseUrl = (store.baseUrl ?? BAU_DA_LILIANA_BASE_URL).replace(/\/+$/, "");
  const { listings, totalCount } = await crawlCatalog(store.id, baseUrl, options.customFetch);
  if (listings.length === 0 && totalCount > 0) {
    throw new Error(`Baú da Liliana reported ${totalCount} cards but no listings parsed.`);
  }

  const catalog = await loadCatalogResolutionData(database);
  const rows = new Map<string, InsertMarketCard>();
  let matchedCount = 0;
  let unmatchedCount = 0;

  for (const listing of listings) {
    if (rows.has(listing.itemId)) continue;
    const identity = resolveBauDaLilianaListing(listing, catalog);
    if (identity.cardSlug) {
      matchedCount += 1;
    } else {
      unmatchedCount += 1;
    }
    rows.set(listing.itemId, toMarketCard(listing, identity, store));
  }

  await upsertMarketCards(Array.from(rows.values()), database);
  await reconcileStoreListings(store.id, Array.from(rows.keys()), database);

  const scanTime = new Date();
  await updateStoreCount(store.id, totalCount, scanTime, database);
  await updateStoreFullScanAt(store.id, scanTime, database);

  return {
    totalSynced: rows.size,
    matchedCount,
    unmatchedCount,
    // The catalog API already carries per-finish stock and price, so no
    // detail-page enrichment is needed for this store.
    enrichedCount: 0,
  };
}
