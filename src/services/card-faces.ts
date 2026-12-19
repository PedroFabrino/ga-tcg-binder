import type { CardEditionFaceRow } from "@/db/repositories/card-face-repository";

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
