"use client";

import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { draftToSavePayload, type DeckDraft } from "@/lib/deck-draft";
import { deckSaveErrorMessage } from "@/lib/deck-save-error";

export type DeckSaveOutcome =
  | { kind: "saved"; cardsVersion: number }
  | { kind: "conflict"; currentVersion: number }
  | { kind: "failed"; message: string };

/** Sends the editor's draft to PUT /api/decks/[id]/cards and reports how it went. */
export function useDeckEditorSave(deckId: string) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);

  const save = async (draft: DeckDraft): Promise<DeckSaveOutcome> => {
    setSaving(true);
    try {
      const res = await fetch(`/api/decks/${deckId}/cards`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draftToSavePayload(draft)),
      });
      const body = await res.json().catch((err: unknown) => {
        console.warn("[deck editor] Could not read the save response:", err);
        return null;
      });
      if (res.status === 409 && typeof body?.currentVersion === "number") {
        return { kind: "conflict", currentVersion: body.currentVersion };
      }
      if (!res.ok) {
        return { kind: "failed", message: deckSaveErrorMessage(body, t, t("common.error")) };
      }
      return { kind: "saved", cardsVersion: Number(body?.cardsVersion ?? draft.baseVersion + 1) };
    } catch (err: unknown) {
      console.warn("[deck editor] Save request failed:", err);
      return { kind: "failed", message: t("common.error") };
    } finally {
      setSaving(false);
    }
  };

  return { save, saving };
}
