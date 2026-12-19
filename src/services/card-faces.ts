import {
  queryAllFacesWithFront,
  type CardEditionFaceRow,
  type CardFaceDatabase,
} from "@/db/repositories/card-face-repository";

/** The other side of a flip printing, as the UI shows it. */
export interface CardBackFace {
  name: string;
  imageUrl: string;
}

/** Indexes faces by the printing they belong to; the first face per printing wins. */
export function buildBackFaceLookup(
  faces: Pick<CardEditionFaceRow, "editionId" | "name" | "imageUrl">[]
): Map<string, CardBackFace> {
  const byEdition = new Map<string, CardBackFace>();
  for (const face of faces) {
    if (!byEdition.has(face.editionId)) {
      byEdition.set(face.editionId, { name: face.name, imageUrl: face.imageUrl });
    }
  }
  return byEdition;
}

/**
 * Every flip card's back face, keyed three ways so any card view can find it from what it
 * already has: the printing id, the front picture's URL, or the card slug.
 */
export interface FlipFaceIndex {
  byEdition: Record<string, CardBackFace>;
  byFrontImage: Record<string, CardBackFace>;
  bySlug: Record<string, CardBackFace>;
}

export function buildFlipFaceIndex(
  faces: { editionId: string; cardSlug: string; name: string; imageUrl: string; frontImageUrl: string }[]
): FlipFaceIndex {
  const index: FlipFaceIndex = { byEdition: {}, byFrontImage: {}, bySlug: {} };
  for (const face of faces) {
    const back = { name: face.name, imageUrl: face.imageUrl };
    index.byEdition[face.editionId] ??= back;
    index.byFrontImage[face.frontImageUrl] ??= back;
    index.bySlug[face.cardSlug] ??= back;
  }
  return index;
}

export async function getFlipFaceIndex(database?: CardFaceDatabase): Promise<FlipFaceIndex> {
  return buildFlipFaceIndex(await queryAllFacesWithFront(database));
}
