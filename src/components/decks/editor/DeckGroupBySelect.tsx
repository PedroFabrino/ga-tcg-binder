"use client";

import { NativeSelect } from "@/components/ui/input";
import { useTranslation } from "@/lib/i18n";
import { DECK_GROUP_MODES, isDeckGroupMode, type DeckGroupMode } from "@/lib/deck-grouping";

const LABEL_KEYS = {
  none: "decks.groupNone",
  type: "decks.groupType",
  element: "decks.groupElement",
  cost: "decks.groupCost",
} as const satisfies Record<DeckGroupMode, string>;

export function DeckGroupBySelect({ value, onChange }: { value: DeckGroupMode; onChange: (mode: DeckGroupMode) => void }) {
  const { t } = useTranslation();
  return (
    <label className="flex items-center gap-2 text-xs text-slate-400">
      <span>{t("decks.editorGroupBy")}</span>
      <NativeSelect
        value={value}
        onChange={(e) => isDeckGroupMode(e.target.value) && onChange(e.target.value)}
        className="h-8 w-auto text-xs"
      >
        {DECK_GROUP_MODES.map((mode) => (
          <option key={mode} value={mode}>{t(LABEL_KEYS[mode])}</option>
        ))}
      </NativeSelect>
    </label>
  );
}
