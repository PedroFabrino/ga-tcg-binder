"use client";

import { useMemo } from "react";
import { Check, CheckCircle2, AlertTriangle } from "lucide-react";
import { groupDeckCards, type DeckGroupMode } from "@/lib/deck-grouping";
import { useTranslation } from "@/lib/i18n";
import type { DeckCard } from "./DeckList";
import type { ShortageItem } from "./ShortageTable";
import { DeckGridTile } from "./DeckGridTile";

interface DeckCardGridProps {
  cards: {
    material: DeckCard[];
    main: DeckCard[];
    side: DeckCard[];
  };
  shortageItems?: ShortageItem[];
  onlyMissing?: boolean;
  onAddOne?: (cardSlug: string, cardName?: string | null, assignedEditionId?: string | null) => Promise<void> | void;
  onAddMissing?: (item: ShortageItem) => Promise<void> | void;
  addingSlug?: string | null;
  /** How Main Deck cards are grouped; other zones are never grouped. */
  groupMode?: DeckGroupMode;
}

interface ZoneSection {
  key: "material" | "main" | "side";
  titleKey: "decks.materialDeck" | "decks.mainDeck" | "decks.sideboard";
  hintKey: "decks.zoneMaterialHint" | "decks.zoneMainHint" | "decks.zoneSideHint";
  max?: number;
  min?: number;
}

const ZONE_SECTIONS: ZoneSection[] = [
  {
    key: "material" as const,
    titleKey: "decks.materialDeck" as const,
    hintKey: "decks.zoneMaterialHint" as const,
    max: 12,
  },
  {
    key: "main" as const,
    titleKey: "decks.mainDeck" as const,
    hintKey: "decks.zoneMainHint" as const,
    min: 60,
  },
  {
    key: "side" as const,
    titleKey: "decks.sideboard" as const,
    hintKey: "decks.zoneSideHint" as const,
    max: 15,
  },
];

export default function DeckCardGrid({
  cards,
  shortageItems = [],
  onlyMissing = false,
  onAddOne,
  onAddMissing,
  addingSlug,
  groupMode = "none",
}: DeckCardGridProps) {
  const { t } = useTranslation();

  const shortageMap = useMemo(() => {
    const map = new Map<string, ShortageItem>();
    shortageItems.forEach((item) => {
      map.set(`${item.zone}-${item.cardSlug}`, item);
      if (!map.has(item.cardSlug)) {
        map.set(item.cardSlug, item);
      }
    });
    return map;
  }, [shortageItems]);

  return (
    <div className="space-y-8 animate-fade-in">
      {ZONE_SECTIONS.map(({ key, titleKey, hintKey, max, min }) => {
        const zoneCards = cards[key] || [];
        const totalCount = zoneCards.reduce((acc, c) => acc + c.quantity, 0);

        const zoneMissingCount = zoneCards.reduce((acc, c) => {
          const item = shortageMap.get(`${c.zone}-${c.cardSlug}`) || shortageMap.get(c.cardSlug);
          const need = c.quantity;
          const have = item ? item.availableQuantity : c.quantity;
          const missing = item ? item.missingQuantity : Math.max(0, need - have);
          return acc + missing;
        }, 0);

        const displayedCards = onlyMissing
          ? zoneCards.filter((card) => {
              const item = shortageMap.get(`${card.zone}-${card.cardSlug}`) || shortageMap.get(card.cardSlug);
              const need = card.quantity;
              const have = item ? item.availableQuantity : card.quantity;
              const missing = item ? item.missingQuantity : Math.max(0, need - have);
              return missing > 0;
            })
          : zoneCards;

        const zoneTitle = t(titleKey);
        const zoneHint = t(hintKey);

        return (
          <section key={key} className="space-y-3" aria-label={zoneTitle}>
            <div className="flex items-baseline justify-between border-b border-white/[0.08] pb-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white tracking-wide">{zoneTitle}</h3>
                <span className="text-[11px] text-slate-500 font-normal">({zoneHint})</span>
              </div>
              <div className="flex items-center gap-2">
                {onlyMissing ? (
                  zoneMissingCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
                      <AlertTriangle className="h-3 w-3" />
                      {t("decks.shortagesCountBadge", { count: zoneMissingCount })}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                      <Check className="h-3 w-3" />
                      {t("decks.ready")}
                    </span>
                  )
                ) : (
                  <span className="font-mono text-xs font-medium text-slate-400">
                    {totalCount}
                    {max ? <span className="text-slate-600"> / {max}</span> : null}
                    {min ? <span className="text-slate-600"> · {t("decks.zoneMinimum", { count: min })}</span> : null}
                  </span>
                )}
              </div>
            </div>

            {displayedCards.length === 0 ? (
              onlyMissing && zoneCards.length > 0 ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-emerald-300 rounded-xl border border-dashed border-emerald-500/20 bg-emerald-500/[0.03]">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>{t("decks.noShortagesInZone", { zone: zoneTitle })} ✨</span>
                </div>
              ) : (
                <p className="py-8 text-center text-xs text-slate-500 rounded-xl border border-dashed border-white/[0.06]">
                  {t("decks.noCardsInZoneNamed", { zone: zoneTitle })}
                </p>
              )
            ) : (
              <div className="space-y-4">
                {groupDeckCards(displayedCards, key === "main" ? groupMode : "none").map((group) => (
                  <div key={group.key} className="space-y-2">
                    {key === "main" && groupMode !== "none" && (
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        {group.key} · {group.cards.reduce((acc, c) => acc + c.quantity, 0)}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                      {group.cards.map((card) => (
                        <DeckGridTile
                          key={card.id || `${card.zone}-${card.cardSlug}`}
                          card={card}
                          item={shortageMap.get(`${card.zone}-${card.cardSlug}`) || shortageMap.get(card.cardSlug)}
                          isAdding={addingSlug === card.cardSlug}
                          onAddOne={onAddOne}
                          onAddMissing={onAddMissing}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
