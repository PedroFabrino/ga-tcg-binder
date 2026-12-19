"use client";

import { useId, useRef, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { Input, NativeSelect } from "@/components/ui/input";
import { getElementColor } from "@/lib/elements";
import { useTranslation } from "@/lib/i18n";
import { useCardSuggest, type CardSuggestionView } from "@/hooks/use-card-suggest";
import { parseQuantityPrefix, roomFor, type DraftCard, type DraftCardInfo } from "@/lib/deck-draft";
import type { DeckRuleZone } from "@/lib/deck-rules";
import { ZONE_LABEL_KEYS } from "./zone-labels";

interface CardSearchBoxProps {
  draftCards: DraftCard[];
  onAdd: (card: DraftCardInfo, zone: DeckRuleZone, quantity: number) => void;
}

const ZONES: DeckRuleZone[] = ["main", "material", "side"];
const SHIFT_ADD_QUANTITY = 4;

function toDraftInfo(card: CardSuggestionView): DraftCardInfo {
  return {
    cardSlug: card.slug,
    cardName: card.name,
    type: card.type,
    level: card.level,
    element: card.element,
    costReserve: card.costReserve,
    costMemory: card.costMemory,
    imageUrl: card.imageUrl,
    backFace: card.backFace,
  };
}

/** Search box with catalog autocomplete; Enter adds, Shift+Enter adds 4. */
export function CardSearchBox({ draftCards, onAdd }: CardSearchBoxProps) {
  const { t } = useTranslation();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState("");
  const [zone, setZone] = useState<DeckRuleZone>("main");
  const [active, setActive] = useState(0);
  const { quantity, query } = parseQuantityPrefix(input);
  const { results, loading } = useCardSuggest(query);
  const open = query.length >= 2;

  const add = (card: CardSuggestionView, copies: number) => {
    onAdd(toDraftInfo(card), zone, copies);
    setInput("");
    setActive(0);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      add(results[Math.min(active, results.length - 1)], e.shiftKey ? SHIFT_ADD_QUANTITY : quantity);
    } else if (e.key === "Escape") {
      setInput("");
    }
  };

  const inDeck = (slug: string) =>
    draftCards.filter((c) => c.cardSlug === slug).reduce((acc, c) => acc + c.quantity, 0);

  return (
    <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <Input
          ref={inputRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={t("decks.editorSearchPlaceholder")}
          aria-label={t("decks.editorSearchLabel")}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          className="pl-9"
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-cyan-400" />}
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-400">
        <span>{t("decks.editorAddTo")}</span>
        <NativeSelect
          value={zone}
          onChange={(e) => setZone(e.target.value as DeckRuleZone)}
          className="h-9 w-auto text-xs"
        >
          {ZONES.map((z) => (
            <option key={z} value={z}>{t(ZONE_LABEL_KEYS[z])}</option>
          ))}
        </NativeSelect>
      </label>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-xl border border-white/[0.1] bg-slate-950/95 p-1 shadow-xl backdrop-blur-md"
        >
          {results.length === 0 && !loading && (
            <li className="px-3 py-2 text-xs text-slate-500">{t("decks.editorNoResults")}</li>
          )}
          {results.map((card, i) => {
            const full = roomFor(draftCards, card.slug, zone) === 0;
            return (
              <li
                key={card.slug}
                role="option"
                aria-selected={i === active}
                aria-disabled={full}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (!full) add(card, quantity);
                }}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${
                  i === active ? "bg-cyan-500/15" : ""
                } ${full ? "cursor-not-allowed opacity-50" : ""}`}
                title={full ? t("decks.editorMaxCopies") : undefined}
              >
                {card.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={card.imageUrl} alt="" className="h-9 w-7 shrink-0 rounded object-cover" />
                ) : (
                  <span className="h-9 w-7 shrink-0 rounded bg-slate-800" />
                )}
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: getElementColor(card.element || "NORM") }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-slate-100">{card.name}</span>
                  {card.backFace && <span className="block truncate text-[10px] text-cyan-300/80">↺ {card.backFace.name}</span>}
                </span>
                {(card.costReserve ?? card.costMemory) != null && (
                  <span className="font-mono text-[10px] text-slate-500">{card.costReserve ?? card.costMemory}</span>
                )}
                <span className="whitespace-nowrap text-[10px] text-slate-400">{t("decks.editorOwned", { count: card.owned })}</span>
                {inDeck(card.slug) > 0 && (
                  <span className="whitespace-nowrap text-[10px] text-emerald-300">{t("decks.editorInDeck", { count: inDeck(card.slug) })}</span>
                )}
                <Plus className="h-3.5 w-3.5 text-cyan-300" />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
