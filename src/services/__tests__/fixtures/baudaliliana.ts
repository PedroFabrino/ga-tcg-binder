/** Trimmed rows captured from the Baú da Liliana catalog API (2026-12-18). */

export function bauRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    slug: "ga-absolving-flames-amb",
    cardName: "Absolving Flames",
    setName: "Mortal Ambition",
    accentLabel: "AMB",
    qtyNormal: 10,
    qtyFoil: 0,
    priceNormal: 1.05,
    priceFoil: 2.8,
    discountPctNormal: 0,
    discountPctFoil: 0,
    effectivePriceNormal: 1.05,
    effectivePriceFoil: 2.8,
    grandArchive: { setPrefix: "AMB", collectorNumber: "094" },
    variant: "normal",
    ...overrides,
  };
}

export const ACCEPTED_CONTRACT_ALTER = bauRow({
  slug: "ga-accepted-contract-doa-alter",
  cardName: "Accepted Contract",
  setName: "Dawn of Ashes Alter Edition",
  accentLabel: "DOA Alter",
  qtyNormal: 8,
  priceNormal: 0.77,
  effectivePriceNormal: 0.77,
  grandArchive: { setPrefix: "DOA Alter", collectorNumber: "069" },
});

export const AIRSHIP_CRUISER_NORMAL = bauRow({
  slug: "ga-airship-cruiser-alc",
  cardName: "Airship Cruiser",
  accentLabel: "ALC",
  qtyNormal: 12,
  qtyFoil: 1,
  priceNormal: 2.45,
  priceFoil: 1.9,
  effectivePriceNormal: 2.45,
  effectivePriceFoil: 1.9,
  grandArchive: { setPrefix: "ALC", collectorNumber: "121" },
});

export const AIRSHIP_CRUISER_FOIL = { ...AIRSHIP_CRUISER_NORMAL, variant: "foil" };

export function bauPage(
  listings: unknown[],
  meta: { page?: number; total?: number; totalPages?: number } = {}
): string {
  return JSON.stringify({
    listings,
    total: meta.total ?? listings.length,
    page: meta.page ?? 1,
    totalPages: meta.totalPages ?? 1,
  });
}
