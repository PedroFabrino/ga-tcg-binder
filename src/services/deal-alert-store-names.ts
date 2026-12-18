/**
 * Labels Deal Alert matches with their Marketplace Store's display name, so a
 * collector can tell apart the same Printing listed by different stores.
 */

import {
  getMarketStores,
  type MarketplaceDatabase,
} from "../db/repositories/marketplace-repository";
import type { DealAlertMatch } from "./deal-alert-format";

export async function withStoreNames(
  matches: DealAlertMatch[],
  database?: MarketplaceDatabase
): Promise<DealAlertMatch[]> {
  if (matches.length === 0) {
    return matches;
  }

  let names: Map<string, string>;
  try {
    const stores = await getMarketStores(database);
    names = new Map(stores.map((store) => [store.id, store.name]));
  } catch (err) {
    console.warn(
      "[deal-alert] Could not load store names; sending alerts without them:",
      err instanceof Error ? err.message : err
    );
    return matches;
  }

  return matches.map((match) => {
    const storeName = names.get(match.listing.storeId);
    return storeName ? { ...match, storeName } : match;
  });
}
