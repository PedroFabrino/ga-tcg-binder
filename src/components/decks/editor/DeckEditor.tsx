"use client";

import { useEffect, useMemo, useReducer, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { ConfirmModal } from "@/components/common";
import { useTranslation } from "@/lib/i18n";
import { deckDraftReducer, draftReport, type DraftCard } from "@/lib/deck-draft";
import type { DeckRuleZone } from "@/lib/deck-rules";
import { useDeckEditorSave } from "@/hooks/use-deck-editor-save";
import { useDeckGroupMode } from "@/hooks/use-deck-group-mode";
import { CardSearchBox } from "./CardSearchBox";
import { DeckEditorZone } from "./DeckEditorZone";
import { DeckEditorFooter } from "./DeckEditorFooter";
import { DeckGroupBySelect } from "./DeckGroupBySelect";

const ZONES: DeckRuleZone[] = ["material", "main", "side"];

interface DeckEditorProps {
  deckId: string;
  initialCards: DraftCard[];
  baseVersion: number;
  /** Called after a successful save, so the page can refetch the deck and shortages. */
  onSaved: () => void;
  /** Leaves edit mode; reloads the deck when the user picks "Reload deck" on a conflict. */
  onClose: (reload: boolean) => void;
}

/** In-place deck editor: search to add, steppers and menus to change, one Save for everything. */
export function DeckEditor({ deckId, initialCards, baseVersion, onSaved, onClose }: DeckEditorProps) {
  const { t } = useTranslation();
  const [draft, dispatch] = useReducer(deckDraftReducer, { cards: initialCards, baseVersion, dirty: false });
  const [groupMode, setGroupMode] = useDeckGroupMode();
  const [conflict, setConflict] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { save, saving } = useDeckEditorSave(deckId);
  const report = useMemo(() => draftReport(draft.cards), [draft.cards]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  useEffect(() => {
    if (!draft.dirty) return;
    const warnBeforeLeaving = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [draft.dirty]);

  const runSave = async (version: number) => {
    setError(null);
    const outcome = await save({ ...draft, baseVersion: version });
    if (outcome.kind === "conflict") {
      setConflict(outcome.currentVersion);
    } else if (outcome.kind === "failed") {
      setError(outcome.message);
    } else {
      setConflict(null);
      dispatch({ type: "reset", cards: draft.cards, baseVersion: outcome.cardsVersion });
      onSaved();
    }
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const from = active.data.current?.zone as DeckRuleZone | undefined;
    const to = over?.data.current?.zone as DeckRuleZone | undefined;
    const cardSlug = active.data.current?.cardSlug as string | undefined;
    if (from && to && cardSlug) dispatch({ type: "move", cardSlug, from, to });
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex-1">
          <CardSearchBox
            draftCards={draft.cards}
            onAdd={(card, zone, quantity) => dispatch({ type: "add", card, zone, quantity })}
          />
        </div>
        <DeckGroupBySelect value={groupMode} onChange={setGroupMode} />
      </div>

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.6fr_1fr]">
          {ZONES.map((zone) => (
            <DeckEditorZone
              key={zone}
              zone={zone}
              allCards={draft.cards}
              groupMode={groupMode}
              sideboardPoints={report.sideboardPoints}
              onAdjust={(card, delta) => dispatch({ type: "adjust", cardSlug: card.cardSlug, zone: card.zone, delta })}
              onMove={(card, to) => dispatch({ type: "move", cardSlug: card.cardSlug, from: card.zone, to })}
              onRemove={(card) => dispatch({ type: "remove", cardSlug: card.cardSlug, zone: card.zone })}
            />
          ))}
        </div>
      </DndContext>

      <DeckEditorFooter
        dirty={draft.dirty}
        saving={saving}
        warnings={report.warnings}
        conflict={conflict !== null}
        error={error}
        onSave={() => runSave(draft.baseVersion)}
        onDiscard={() => setConfirmDiscard(true)}
        onDone={() => onClose(false)}
        onReload={() => onClose(true)}
        onOverwrite={() => conflict !== null && runSave(conflict)}
      />

      {confirmDiscard && (
        <ConfirmModal
          title={t("decks.editorDiscardTitle")}
          message={t("decks.editorDiscardMessage")}
          confirmLabel={t("decks.editorDiscard")}
          onConfirm={() => {
            setConfirmDiscard(false);
            onClose(false);
          }}
          onClose={() => setConfirmDiscard(false)}
        />
      )}
    </div>
  );
}
