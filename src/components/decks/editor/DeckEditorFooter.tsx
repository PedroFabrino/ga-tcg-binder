"use client";

import { AlertTriangle, Loader2, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import { deckRuleMessage } from "@/lib/deck-rule-messages";
import type { DeckRuleIssue } from "@/lib/deck-rules";

interface DeckEditorFooterProps {
  dirty: boolean;
  saving: boolean;
  warnings: DeckRuleIssue[];
  conflict: boolean;
  error: string | null;
  onSave: () => void;
  onDiscard: () => void;
  onDone: () => void;
  onReload: () => void;
  onOverwrite: () => void;
}

/** Sticky bar under the editor: rule warnings, save state, and the conflict choice. */
export function DeckEditorFooter({
  dirty,
  saving,
  warnings,
  conflict,
  error,
  onSave,
  onDiscard,
  onDone,
  onReload,
  onOverwrite,
}: DeckEditorFooterProps) {
  const { t } = useTranslation();

  return (
    <div className="sticky bottom-0 z-20 -mx-1 space-y-2 rounded-t-2xl border border-white/[0.08] bg-slate-950/95 p-3 shadow-[0_-10px_30px_rgba(0,0,0,0.5)] backdrop-blur-md">
      {warnings.length > 0 && (
        <ul className="space-y-0.5" aria-live="polite">
          {warnings.map((w) => (
            <li key={w.code} className="flex items-start gap-1.5 text-[11px] text-amber-300">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              <span>{deckRuleMessage(w, t)}</span>
            </li>
          ))}
        </ul>
      )}

      {conflict && (
        <div role="alert" className="flex flex-col gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-2 text-xs text-rose-200 sm:flex-row sm:items-center sm:justify-between">
          <span>{t("decks.editorConflict")}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={onReload}>{t("decks.editorConflictReload")}</Button>
            <Button size="sm" variant="outline" onClick={onOverwrite} className="border-rose-400/40 text-rose-200">
              {t("decks.editorConflictOverwrite")}
            </Button>
          </div>
        </div>
      )}
      {error && !conflict && <p role="alert" className="text-xs text-rose-300">{error}</p>}

      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs ${dirty ? "text-cyan-300" : "text-slate-500"}`}>
          {dirty ? t("decks.editorUnsaved") : t("decks.editorNoChanges")}
        </span>
        <div className="flex gap-2">
          {dirty ? (
            <>
              <Button size="sm" variant="ghost" onClick={onDiscard} disabled={saving}>
                <RotateCcw className="h-3.5 w-3.5" /> {t("decks.editorDiscard")}
              </Button>
              <Button size="sm" onClick={onSave} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {saving ? t("decks.editorSaving") : t("common.save")}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" onClick={onDone}>{t("decks.editorDone")}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
