import type { CardBackFace, FlipFaceIndex } from "@/services/card-faces";

/**
 * Client cache of the flip index: fetched once per page load and shared by every card view,
 * so no view has to load or pass back faces itself.
 */
const EMPTY: FlipFaceIndex = { byEdition: {}, byFrontImage: {}, bySlug: {} };

let index: FlipFaceIndex = EMPTY;
let requested = false;
const listeners = new Set<() => void>();

function load() {
  if (requested || typeof fetch === "undefined") return;
  requested = true;
  fetch("/api/catalog/faces")
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`status ${res.status}`))))
    .then((data: FlipFaceIndex) => {
      index = { byEdition: data.byEdition ?? {}, byFrontImage: data.byFrontImage ?? {}, bySlug: data.bySlug ?? {} };
      listeners.forEach((notify) => notify());
    })
    .catch((error: unknown) => {
      console.warn("[flip-faces] Could not load back faces; cards show their front only.", error);
      requested = false;
    });
}

export function subscribeFlipFaces(notify: () => void): () => void {
  listeners.add(notify);
  load();
  return () => listeners.delete(notify);
}

export function getFlipFaceSnapshot(): FlipFaceIndex {
  return index;
}

export function getServerFlipFaceSnapshot(): FlipFaceIndex {
  return EMPTY;
}

export interface CardFaceKey {
  editionId?: string | null;
  imageUrl?: string | null;
  cardSlug?: string | null;
}

/** Finds a card's back face: exact printing first, then its front picture, then the card. */
export function findBackFace(faces: FlipFaceIndex, key: CardFaceKey): CardBackFace | null {
  return (
    (key.editionId && faces.byEdition[key.editionId]) ||
    (key.imageUrl && faces.byFrontImage[key.imageUrl]) ||
    (key.cardSlug && faces.bySlug[key.cardSlug]) ||
    null
  );
}

/** Test hook: replaces the cached index. */
export function setFlipFacesForTests(next: FlipFaceIndex | null) {
  index = next ?? EMPTY;
  requested = next !== null;
  listeners.forEach((notify) => notify());
}
