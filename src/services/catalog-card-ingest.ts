import {
  upsertCatalogCard,
  upsertCatalogCardEdition,
  upsertCatalogCardCirculation,
  type CatalogDatabase,
} from "@/db/repositories/catalog-repository";
import {
  upsertCardEditionFace,
  type CardEditionFaceInsert,
} from "@/db/repositories/card-face-repository";

const GATCG_API_ORIGIN = "https://api.gatcg.com";

export interface GatcgApiCirculation {
  uuid?: string;
  kind?: string;
  foil?: boolean;
  population?: number;
  printing?: boolean;
}

/** Another face of a flip printing, as nested in an edition by the official API. */
export interface GatcgApiOrientation {
  name?: string;
  slug?: string;
  effect?: string | null;
  effect_raw?: string | null;
  edition?: {
    uuid?: string;
    image?: string;
    orientation?: string;
  };
}

export interface GatcgApiEdition {
  uuid: string;
  collector_number?: string;
  rarity?: number;
  image?: string;
  set?: {
    prefix?: string;
    name?: string;
  };
  circulations?: GatcgApiCirculation[];
  other_orientations?: GatcgApiOrientation[] | null;
}

export interface GatcgApiCard {
  slug: string;
  name: string;
  element?: string;
  elements?: string[];
  classes?: string[];
  types?: string[];
  subtypes?: string[];
  effect?: string;
  effect_raw?: string;
  cost_reserve?: number | null;
  cost_memory?: number | null;
  level?: number | null;
  speed?: boolean | null;
  editions?: GatcgApiEdition[];
  result_editions?: GatcgApiEdition[];
}

export interface IngestCounts {
  editions: number;
  circulations: number;
  faces: number;
  firstEditionId: string | null;
}

function resolveBaseElement(card: GatcgApiCard): string {
  const nonExalted = card.elements?.find((el) => el.toUpperCase() !== "EXALTED");
  if (nonExalted) return nonExalted;
  if (card.element && card.element.toUpperCase() !== "EXALTED") return card.element;
  return "NORM";
}

export function toAbsoluteImageUrl(image?: string | null): string {
  if (!image) return "";
  return image.startsWith("http") ? image : `${GATCG_API_ORIGIN}${image}`;
}

/**
 * Maps an edition's `other_orientations` to face rows. Faces without their own
 * edition id, name or image are skipped: they cannot be shown.
 */
export function mapEditionFaces(
  cardSlug: string,
  edition: GatcgApiEdition
): CardEditionFaceInsert[] {
  const faces: CardEditionFaceInsert[] = [];
  for (const other of edition.other_orientations ?? []) {
    const faceId = other.edition?.uuid;
    const imageUrl = toAbsoluteImageUrl(other.edition?.image);
    if (!faceId || !other.name || !imageUrl) continue;
    faces.push({
      id: faceId,
      editionId: edition.uuid,
      cardSlug,
      orientation: other.edition?.orientation || "back",
      name: other.name,
      faceSlug: other.slug ?? null,
      effect: other.effect || other.effect_raw || null,
      imageUrl,
    });
  }
  return faces;
}

/** Upserts one API card with its editions, circulations and flip faces. */
export async function ingestApiCard(
  card: GatcgApiCard,
  database?: CatalogDatabase
): Promise<IngestCounts> {
  await upsertCatalogCard(
    {
      slug: card.slug,
      name: card.name,
      element: resolveBaseElement(card),
      class: card.classes?.[0] || "ALL",
      type: card.types?.[0] || "UNKNOWN",
      subtypes: JSON.stringify(card.subtypes || []),
      effect: card.effect || card.effect_raw || "",
      costReserve: card.cost_reserve ?? null,
      costMemory: card.cost_memory ?? null,
      level: card.level ?? null,
      speed: card.speed ? true : false,
    },
    database
  );

  const counts: IngestCounts = { editions: 0, circulations: 0, faces: 0, firstEditionId: null };
  for (const edition of card.editions || card.result_editions || []) {
    if (!edition.uuid) continue;
    counts.firstEditionId ??= edition.uuid;
    await upsertCatalogCardEdition(
      {
        id: edition.uuid,
        cardSlug: card.slug,
        setPrefix: edition.set?.prefix || "UNK",
        setName: edition.set?.name || "Unknown Set",
        collectorNumber: edition.collector_number || "000",
        rarity: edition.rarity ?? 0,
        imageUrl: toAbsoluteImageUrl(edition.image),
      },
      database
    );
    counts.editions++;

    for (const circ of edition.circulations || []) {
      await upsertCatalogCardCirculation(
        {
          id: circ.uuid || `${edition.uuid}-${circ.kind || "CIRC"}-${circ.foil ? "FOIL" : "NON"}`,
          editionId: edition.uuid,
          kind: circ.kind || (circ.foil ? "FOIL" : "NONFOIL"),
          population: circ.population ?? 0,
          foil: Boolean(circ.foil),
          printing: Boolean(circ.printing),
        },
        database
      );
      counts.circulations++;
    }

    for (const face of mapEditionFaces(card.slug, edition)) {
      await upsertCardEditionFace(face, database);
      counts.faces++;
    }
  }
  return counts;
}
