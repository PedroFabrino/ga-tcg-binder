"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import type { WantlistAddChoice } from "@/lib/wantlist-add-mode";
import { WANTLIST_MODE_LABEL_KEYS } from "./wantlist-mode-labels";

const CHOICES: WantlistAddChoice[] = ["any", "printing_normal", "printing_foil"];

interface WantlistPromptProps {
  /** The printing selected on the card, e.g. "DOA #001". */
  printingLabel: string;
  onChoose: (choice: WantlistAddChoice, alwaysUse: boolean) => void;
  onCancel: () => void;
}

/** Asks whether the want is for any printing or the selected printing in a given finish. */
export default function WantlistPrompt({ printingLabel, onChoose, onCancel }: WantlistPromptProps) {
  const { t } = useTranslation();
  const [alwaysUse, setAlwaysUse] = useState(false);

  return (
    <div role="dialog" aria-label={t("catalog.wantlistPromptTitle")} className="space-y-2 rounded-lg border border-rose-400/30 bg-rose-500/[0.06] p-2.5 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold text-rose-100">{t("catalog.wantlistPromptTitle")}</p>
          <p className="font-mono text-[10px] text-slate-400">{printingLabel}</p>
        </div>
        <button onClick={onCancel} aria-label={t("common.cancel")} className="text-slate-500 hover:text-white">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid gap-1">
        {CHOICES.map((choice) => (
          <button
            key={choice}
            onClick={() => onChoose(choice, alwaysUse)}
            className="rounded-md border border-white/[0.08] bg-black/20 px-2 py-1.5 text-left text-[11px] font-medium text-slate-200 transition-colors hover:border-rose-400/40 hover:bg-rose-500/15"
          >
            {t(WANTLIST_MODE_LABEL_KEYS[choice])}
          </button>
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-400">
        <input type="checkbox" checked={alwaysUse} onChange={(e) => setAlwaysUse(e.target.checked)} className="accent-rose-400" />
        {t("catalog.wantlistAlwaysUse")}
      </label>
    </div>
  );
}
