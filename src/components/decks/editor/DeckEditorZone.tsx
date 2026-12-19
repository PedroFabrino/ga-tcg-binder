"use client";

import { useDroppable } from "@dnd-kit/core";
import { useTranslation } from "@/lib/i18n";
import { draftKey, roomFor, type DraftCard } from "@/lib/deck-draft";
import { STANDARD_RULES, type DeckRuleZone } from "@/lib/deck-rules";
import { groupDeckCards, type DeckGroupMode } from "@/lib/deck-grouping";
import { DeckEditorRow } from "./DeckEditorRow";
import { ZONE_LABEL_KEYS } from "./zone-labels";

interface DeckEditorZoneProps {
  zone: DeckRuleZone;
  allCards: DraftCard[];
  groupMode: DeckGroupMode;
  sideboardPoints: number;
  onAdjust: (card: DraftCard, delta: number) => void;
  onMove: (card: DraftCard, to: DeckRuleZone) => void;
  onRemove: (card: DraftCard) => void;
}

function ZoneCount({ zone, count, sideboardPoints }: { zone: DeckRuleZone; count: number; sideboardPoints: number }) {
  const { t } = useTranslation();
  const rules = STANDARD_RULES;
  if (zone === "main") {
    const short = count < rules.mainMinimum;
    return (
      <span className={`font-mono text-[11px] ${short ? "text-amber-300" : "text-emerald-300"}`}>
        {count} <span className="text-slate-500">· {t("decks.zoneMinimum", { count: rules.mainMinimum })}</span>
      </span>
    );
  }
  if (zone === "material") {
    return (
      <span className={`font-mono text-[11px] ${count > rules.materialMaximum ? "text-amber-300" : "text-slate-300"}`}>
        {count} <span className="text-slate-500">/ {rules.materialMaximum}</span>
      </span>
    );
  }
  const over = count > rules.sideboardMaxCards || sideboardPoints > rules.sideboardMaxPoints;
  return (
    <span className={`font-mono text-[11px] ${over ? "text-amber-300" : "text-slate-300"}`}>
      {count} <span className="text-slate-500">/ {rules.sideboardMaxCards}</span>
      <span className="text-slate-500"> · {t("decks.editorSideboardPoints", { points: sideboardPoints, limit: rules.sideboardMaxPoints })}</span>
    </span>
  );
}

/** One deck zone column; also the drop target for cards dragged from other zones. */
export function DeckEditorZone({
  zone,
  allCards,
  groupMode,
  sideboardPoints,
  onAdjust,
  onMove,
  onRemove,
}: DeckEditorZoneProps) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: `zone:${zone}`, data: { zone } });
  const cards = allCards.filter((c) => c.zone === zone);
  const count = cards.reduce((acc, c) => acc + c.quantity, 0);
  const groups = groupDeckCards(cards, zone === "main" ? groupMode : "none");

  return (
    <section
      ref={setNodeRef}
      aria-label={t(ZONE_LABEL_KEYS[zone])}
      className={`flex min-h-[12rem] flex-col rounded-2xl border p-3 transition-colors ${
        isOver ? "border-cyan-400/60 bg-cyan-500/[0.06]" : "border-white/[0.06] bg-slate-900/40"
      }`}
    >
      <header className="mb-2 flex items-baseline justify-between border-b border-white/[0.06] pb-2">
        <h3 className="text-sm font-semibold text-white">{t(ZONE_LABEL_KEYS[zone])}</h3>
        <ZoneCount zone={zone} count={count} sideboardPoints={sideboardPoints} />
      </header>

      {cards.length === 0 ? (
        <p className="m-auto px-4 py-6 text-center text-[11px] text-slate-500">{t("decks.editorEmptyZone")}</p>
      ) : (
        <div className="space-y-2">
          {groups.map((group) => (
            <div key={group.key}>
              {groupMode !== "none" && zone === "main" && (
                <p className="px-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.key} · {group.cards.reduce((acc, c) => acc + c.quantity, 0)}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.cards.map((card) => (
                  <DeckEditorRow
                    key={draftKey(card)}
                    card={card}
                    canIncrease={roomFor(allCards, card.cardSlug, card.zone) > 0}
                    onAdjust={(delta) => onAdjust(card, delta)}
                    onMove={(to) => onMove(card, to)}
                    onRemove={() => onRemove(card)}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
