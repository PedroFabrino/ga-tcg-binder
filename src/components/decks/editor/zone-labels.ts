import type { DeckRuleZone } from "@/lib/deck-rules";

/** Zone names stay in canonical English in every locale (game nomenclature). */
export const ZONE_LABEL_KEYS = {
  main: "decks.mainDeck",
  material: "decks.materialDeck",
  side: "decks.sideboard",
} as const satisfies Record<DeckRuleZone, string>;
