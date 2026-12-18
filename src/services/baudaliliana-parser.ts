/**
 * Parser for the Baú da Liliana (https://www.baudaliliana.com.br) catalog API.
 *
 * The storefront is a Next.js app whose Grand Archive singles page is rendered
 * in the browser from `GET /api/catalog?game=grand-archive&page=N&limit=48`.
 * The response lists only in-stock cards and splits each card into one row per
 * finish (`variant: "normal" | "foil"`), carrying the official Grand Archive
 * set prefix and collector number. This module validates that payload at the
 * boundary and never throws: malformed rows are dropped.
 */

import { formatBrlPrice } from "./lootcards-parser";

export const BAU_DA_LILIANA_BASE_URL = "https://www.baudaliliana.com.br";
export const BAU_DA_LILIANA_PAGE_SIZE = 48;

export type BauDaLilianaFinish = "normal" | "foil";

export interface ParsedBauDaLilianaListing {
  /** Store slug, e.g. `ga-absolving-flames-amb`. */
  slug: string;
  finish: BauDaLilianaFinish;
  cardName: string;
  /** Official Grand Archive set prefix, e.g. `AMB`, `DOA Alter`, `PRD 1st`. */
  setPrefix: string;
  collectorNumber: string;
  quantity: number;
  /** Price after the store's discount, in BRL. */
  priceNumeric: number;
  price: string;
}

export interface BauDaLilianaCatalogPage {
  listings: ParsedBauDaLilianaListing[];
  total: number;
  page: number;
  totalPages: number;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(input: unknown): unknown {
  if (typeof input !== "string") {
    return input;
  }
  try {
    return JSON.parse(input);
  } catch {
    console.warn("[baudaliliana-parser] Response is not valid JSON");
    return null;
  }
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Builds the product page URL for a store slug. */
export function buildBauDaLilianaProductUrl(slug: string, baseUrl = BAU_DA_LILIANA_BASE_URL): string {
  return `${baseUrl.replace(/\/+$/, "")}/grand-archive/cards/${encodeURIComponent(slug)}`;
}

/** Builds the in-stock catalog API URL for one page. */
export function buildBauDaLilianaCatalogUrl(page: number, baseUrl = BAU_DA_LILIANA_BASE_URL): string {
  const root = baseUrl.replace(/\/+$/, "");
  return `${root}/api/catalog?game=grand-archive&sort=name-asc&page=${page}&limit=${BAU_DA_LILIANA_PAGE_SIZE}`;
}

/** Builds the per-set stock summary URL used by the Count Poll. */
export function buildBauDaLilianaStockUrl(baseUrl = BAU_DA_LILIANA_BASE_URL): string {
  return `${baseUrl.replace(/\/+$/, "")}/api/catalog/ga-stock`;
}

/** Stable listing key: one Listing per store slug and finish. */
export function bauDaLilianaItemId(listing: Pick<ParsedBauDaLilianaListing, "slug" | "finish">): string {
  return `${listing.slug}-${listing.finish}`;
}

export function parseBauDaLilianaListing(row: unknown): ParsedBauDaLilianaListing | null {
  if (!isRecord(row)) return null;

  const slug = readString(row.slug);
  const cardName = readString(row.cardName);
  if (!slug || !cardName) return null;

  const finish: BauDaLilianaFinish = row.variant === "foil" ? "foil" : "normal";
  const isFoil = finish === "foil";

  const quantity = readNumber(isFoil ? row.qtyFoil : row.qtyNormal) ?? 0;
  if (quantity <= 0) return null;

  const priceNumeric =
    readNumber(isFoil ? row.effectivePriceFoil : row.effectivePriceNormal) ??
    readNumber(isFoil ? row.priceFoil : row.priceNormal) ??
    0;

  const grandArchive = isRecord(row.grandArchive) ? row.grandArchive : {};
  const setPrefix = readString(grandArchive.setPrefix) || readString(row.accentLabel);
  const collectorNumber = readString(grandArchive.collectorNumber);

  return {
    slug,
    finish,
    cardName,
    setPrefix,
    collectorNumber,
    quantity: Math.floor(quantity),
    priceNumeric,
    price: formatBrlPrice(Math.round(priceNumeric * 100)),
  };
}

export function parseBauDaLilianaCatalogResponse(input: unknown): BauDaLilianaCatalogPage {
  const data = parseJson(input);
  if (!isRecord(data)) {
    return { listings: [], total: 0, page: 1, totalPages: 0 };
  }

  const rows = Array.isArray(data.listings) ? data.listings : [];
  const listings = rows
    .map(parseBauDaLilianaListing)
    .filter((listing): listing is ParsedBauDaLilianaListing => listing !== null);

  return {
    listings,
    total: readNumber(data.total) ?? listings.length,
    page: readNumber(data.page) ?? 1,
    totalPages: readNumber(data.totalPages) ?? (listings.length > 0 ? 1 : 0),
  };
}

/**
 * Reads the `/api/catalog/ga-stock` summary (`{ bySet: { [setName]: count } }`)
 * into a total in-stock card count plus a fingerprint of the per-set counts,
 * so the Count Poll also notices stock moving between sets at an equal total.
 */
export function parseBauDaLilianaStockSummary(
  input: unknown
): { count: number; fingerprint: string } | null {
  const data = parseJson(input);
  if (!isRecord(data) || !isRecord(data.bySet)) {
    return null;
  }

  const entries = Object.entries(data.bySet)
    .map(([set, value]) => [set, readNumber(value)] as const)
    .filter((entry): entry is readonly [string, number] => entry[1] !== null)
    .sort(([a], [b]) => a.localeCompare(b));

  const count = entries.reduce((sum, [, value]) => sum + value, 0);
  const fingerprint = entries.map(([set, value]) => `${set}:${value}`).join("|");
  return { count, fingerprint };
}
