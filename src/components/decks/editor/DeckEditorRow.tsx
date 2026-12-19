"use client";

import { useDraggable } from "@dnd-kit/core";
import { GripVertical, Minus, MoreVertical, Plus, RefreshCw } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CardPreviewTrigger } from "@/components/CardHoverPreview";
import { getElementColor } from "@/lib/elements";
import { useTranslation } from "@/lib/i18n";
import { draftKey, type DraftCard } from "@/lib/deck-draft";
import type { DeckRuleZone } from "@/lib/deck-rules";
import { ZONE_LABEL_KEYS } from "./zone-labels";

const ZONES: DeckRuleZone[] = ["main", "material", "side"];

interface DeckEditorRowProps {
  card: DraftCard;
  canIncrease: boolean;
  onAdjust: (delta: number) => void;
  onMove: (to: DeckRuleZone) => void;
  onRemove: () => void;
}

/** One card in the editor: quantity steppers, a move/remove menu, and a drag handle. */
export function DeckEditorRow({ card, canIncrease, onAdjust, onMove, onRemove }: DeckEditorRowProps) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: draftKey(card),
    data: { cardSlug: card.cardSlug, zone: card.zone },
  });
  const name = card.cardName;
  const cost = card.costReserve ?? card.costMemory;

  return (
    <li
      ref={setNodeRef}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs transition-colors hover:bg-white/[0.04] ${
        isDragging ? "z-20 bg-slate-800 shadow-lg" : ""
      }`}
    >
      <button
        type="button"
        {...listeners}
        {...attributes}
        className="cursor-grab touch-none text-slate-600 hover:text-slate-300"
        aria-label={t("decks.editorDragHandle", { name })}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: getElementColor(card.element || "NORM") }} />
      <CardPreviewTrigger
        name={name}
        slug={card.cardSlug}
        imageUrl={card.imageUrl}
        backImageUrl={card.backFace?.imageUrl}
        element={card.element}
        className="min-w-0 flex-1"
      >
        <span className="block truncate text-slate-200">{name}</span>
      </CardPreviewTrigger>
      {card.backFace && (
        <span title={card.backFace.name} aria-label={t("common.flipCardBadge")}>
          <RefreshCw className="h-3 w-3 text-cyan-300/80" />
        </span>
      )}
      {cost != null && <span className="w-4 text-right font-mono text-[10px] text-slate-500">{cost}</span>}

      <button
        type="button"
        onClick={() => onAdjust(-1)}
        className="rounded p-0.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
        aria-label={t("decks.editorDecrease", { name })}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-5 text-center font-mono font-semibold text-slate-200">{card.quantity}</span>
      <button
        type="button"
        onClick={() => onAdjust(1)}
        disabled={!canIncrease}
        className="rounded p-0.5 text-slate-400 hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
        aria-label={t("decks.editorIncrease", { name })}
        title={canIncrease ? undefined : t("decks.editorMaxCopies")}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="rounded p-0.5 text-slate-500 hover:bg-white/[0.06] hover:text-white"
            aria-label={t("decks.editorCardActions", { name })}
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {ZONES.filter((z) => z !== card.zone).map((z) => (
            <DropdownMenuItem key={z} onSelect={() => onMove(z)}>
              {t("decks.editorMoveTo", { zone: t(ZONE_LABEL_KEYS[z]) })}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onRemove} className="text-rose-300">
            {t("decks.editorRemove")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
