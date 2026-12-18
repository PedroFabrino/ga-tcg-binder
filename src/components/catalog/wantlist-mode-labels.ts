import type { TranslationKey } from "@ga/contracts";
import type { WantlistAddMode } from "@/lib/wantlist-add-mode";

export const WANTLIST_MODE_LABEL_KEYS: Record<WantlistAddMode, TranslationKey> = {
  ask: "catalog.wantlistModeAsk",
  any: "catalog.wantlistModeAny",
  printing_normal: "catalog.wantlistModePrintingNormal",
  printing_foil: "catalog.wantlistModePrintingFoil",
};
