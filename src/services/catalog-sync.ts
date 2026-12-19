import { remapPlaceholderDeckCardsToFaces } from "@/db/repositories/card-face-repository";
import { ingestApiCard, type GatcgApiCard } from "./catalog-card-ingest";
import { syncFeaturedSetsFromApi } from "./featured-set-sync";

export type {
  GatcgApiCard,
  GatcgApiCirculation,
  GatcgApiEdition,
} from "./catalog-card-ingest";

export interface GatcgApiResponse {
  data: GatcgApiCard[];
  has_more: boolean;
  page: number;
  page_size: number;
  total_cards: number;
  total_pages: number;
}

export interface SyncStats {
  cardsSynced: number;
  editionsSynced: number;
  circulationsSynced: number;
  facesSynced: number;
  placeholderDeckCardsRemapped: number;
  pagesFetched: number;
  durationMs: number;
  featuredSetGroupsSynced: number;
  setDefinitionsSynced: number;
}

export async function syncCatalogFromApi(
  options: {
    targetDb?: any;
    maxPages?: number;
    onProgress?: (progress: { page: number; totalPages: number; cardsCount: number }) => void;
  } = {}
): Promise<SyncStats> {
  const database = options.targetDb;
  const startTime = Date.now();
  let currentPage = 1;
  let totalPages = 1;
  let totalCardsCount = 0;
  let totalEditionsCount = 0;
  let totalCirculationsCount = 0;
  let totalFacesCount = 0;

  // Phase 1: Ingest featured sets before cards/editions
  const featuredStats = await syncFeaturedSetsFromApi(database);

  while (currentPage <= totalPages) {
    if (options.maxPages && currentPage > options.maxPages) {
      break;
    }

    const response = await fetch(`https://api.gatcg.com/cards/search?page=${currentPage}&page_size=50`);
    if (!response.ok) {
      throw new Error(`Failed to fetch page ${currentPage} from api.gatcg.com: ${response.statusText}`);
    }

    const json: GatcgApiResponse = await response.json();
    totalPages = json.total_pages || 1;
    const cardsData = json.data || [];

    for (const card of cardsData) {
      const counts = await ingestApiCard(card, database);
      totalCardsCount++;
      totalEditionsCount += counts.editions;
      totalCirculationsCount += counts.circulations;
      totalFacesCount += counts.faces;
    }

    if (options.onProgress) {
      options.onProgress({
        page: currentPage,
        totalPages,
        cardsCount: totalCardsCount,
      });
    }

    currentPage++;
  }

  const placeholderDeckCardsRemapped = await remapPlaceholderDeckCardsToFaces(database);

  return {
    cardsSynced: totalCardsCount,
    editionsSynced: totalEditionsCount,
    circulationsSynced: totalCirculationsCount,
    facesSynced: totalFacesCount,
    placeholderDeckCardsRemapped,
    pagesFetched: currentPage - 1,
    durationMs: Date.now() - startTime,
    featuredSetGroupsSynced: featuredStats.featuredSetGroupsSynced,
    setDefinitionsSynced: featuredStats.setDefinitionsSynced,
  };
}

/**
 * On-demand sync for a single card by slug or name query from official Grand Archive API.
 * Ensures cards imported from Omnidex/TTS decklists that aren't yet in local catalog can be added immediately.
 */
export async function syncSingleCardFromApi(
  query: string,
  targetDb?: any
): Promise<{ cardSlug: string; editionId: string } | null> {
  try {
    const res = await fetch(`https://api.gatcg.com/cards/search?name=${encodeURIComponent(query)}`);
    if (!res.ok) return null;
    const json: GatcgApiResponse = await res.json();
    const cardData = json.data?.[0];
    if (!cardData) return null;

    const { firstEditionId } = await ingestApiCard(cardData, targetDb);
    return firstEditionId ? { cardSlug: cardData.slug, editionId: firstEditionId } : null;
  } catch (e) {
    console.error("Failed to sync single card on demand:", e);
    return null;
  }
}
