"use client";

import { useSyncExternalStore } from "react";
import type { CardBackFace } from "@/services/card-faces";
import {
  findBackFace,
  getFlipFaceSnapshot,
  getServerFlipFaceSnapshot,
  subscribeFlipFaces,
  type CardFaceKey,
} from "@/lib/flip-faces-store";

/**
 * The back face of a flip card, or null. A back face passed in explicitly wins; otherwise
 * it comes from the shared flip index by printing, front picture or card slug.
 */
export function useBackFace(key: CardFaceKey & { backFace?: CardBackFace | null }): CardBackFace | null {
  const faces = useSyncExternalStore(subscribeFlipFaces, getFlipFaceSnapshot, getServerFlipFaceSnapshot);
  return key.backFace ?? findBackFace(faces, key);
}
