# 0033: Baú da Liliana store integration via its catalog JSON API

## Status

Accepted

## Context

Baú da Liliana (`https://www.baudaliliana.com.br`) is a Brazilian singles store with a Grand Archive catalog (~650 in-stock cards). Its storefront is a custom Next.js app on Vercel. The `/grand-archive/cards` page is rendered in the browser and its server HTML carries no listing data (no `__NEXT_DATA__`); the data comes from a JSON endpoint:

```
GET /api/catalog?game=grand-archive&sort=name-asc&page=N&limit=48
→ { listings, total, page, totalPages }
```

- Only in-stock cards are returned; `limit` is capped at 48 cards per page (~14 pages).
- Each card is split into one row per finish (`variant: "normal" | "foil"`), with `qtyNormal/qtyFoil`, `priceNormal/priceFoil` and discounted `effectivePriceNormal/effectivePriceFoil`.
- `grandArchive.setPrefix` and `grandArchive.collectorNumber` are the official Grand Archive values (e.g. `DOA Alter` #069, `PRD 1st`), the same ones stored in `card_editions`.
- `GET /api/catalog/ga-stock` returns in-stock counts per set (`{ bySet }`).
- Product pages live at `/grand-archive/cards/<slug>`.

The only HTML alternative is ~680 product pages with JSON-LD, about 50× more requests.

## Decision

1. **New Marketplace Platform `baudaliliana`**, registered in `seedMarketStores()` as store `baudaliliana`, and crawled as a Market Crawl adapter (`bauDaLilianaCrawlAdapter`, ADR 0025) that emits the normalized `CrawledListing`.
2. **Listing identity**: one Listing per store slug and finish, `itemId = <slug>-<normal|foil>`, row id `mkt-baudaliliana-<itemId>`. Price is the BRL effective (post-discount) price; quantity is the finish's stock; condition is `NM`.
3. **Printing match first**: the Listing Resolver gains an opt-in `matchPrinting` that resolves by official set prefix + collector number before the name fallback, so Alter / 1st Edition printings that share a collector number with the base set resolve to the right Printing.
4. **Same per-store lifecycle** as Lootcards: upsert, reconcile vanished stock to 0, record count and full-scan time, then the Market Sync runner writes the Notification Outbox and delivers notifications. The first notification run records a baseline (`bootstrapIfNeverNotified`) so the existing catalog is not announced as new stock. No detail-page enrichment is needed because the list API already carries per-finish stock and price.
5. **Fail fast**: a page that still fails after transport retries aborts the sync before upsert/reconcile, so a partial crawl never zeroes real stock.
6. **Count Poll** uses `/api/catalog/ga-stock`: the summed count, plus a per-set fingerprint as the latest-card reference, so stock moving between sets at an equal total also triggers a rescan.
7. **Pacing**: 1s between catalog pages (~14 requests per full sync).

## Consequences

- Exact Printing matching without text heuristics for all official prefixes.
- The endpoint is private and undocumented; a payload change degrades to an empty parse, which aborts the sync (count > 0 with zero listings) instead of wiping listings.
- The store's `robots.txt` disallows `/api/`. The crawl is low-volume and served from Vercel's edge cache, but permission from the store owner should be obtained; the store can be turned off with `EXCLUDED_STORES=baudaliliana` or by disabling it in `market_stores`.
