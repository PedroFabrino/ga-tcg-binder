"use client";

import React from "react";
import { Heart } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { WANTLIST_ADD_MODES, type WantlistAddMode } from "@/lib/wantlist-add-mode";
import { WANTLIST_MODE_LABEL_KEYS } from "@/components/catalog/wantlist-mode-labels";

interface SettingsWantlistSectionProps {
  wantlistAddMode: WantlistAddMode;
  setWantlistAddMode: (mode: WantlistAddMode) => void;
  loading: boolean;
}

export function SettingsWantlistSection({ wantlistAddMode, setWantlistAddMode, loading }: SettingsWantlistSectionProps) {
  const { t } = useTranslation();

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Heart className="h-4 w-4 text-rose-400" />
        <h4 className="text-sm font-semibold text-white">{t("settings.wantlistAddTitle")}</h4>
      </div>
      <p className="text-xs text-slate-400 leading-relaxed">{t("settings.wantlistAddDesc")}</p>
      <div role="radiogroup" aria-label={t("settings.wantlistAddTitle")} className="grid grid-cols-1 gap-1.5">
        {WANTLIST_ADD_MODES.map((mode) => (
          <label
            key={mode}
            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
              wantlistAddMode === mode
                ? "border-rose-400/40 bg-rose-500/10 text-rose-100"
                : "border-white/[0.06] text-slate-300 hover:border-white/[0.12]"
            }`}
          >
            <input
              type="radio"
              name="wantlist-add-mode"
              value={mode}
              checked={wantlistAddMode === mode}
              onChange={() => setWantlistAddMode(mode)}
              disabled={loading}
              className="accent-rose-400"
            />
            {t(WANTLIST_MODE_LABEL_KEYS[mode])}
          </label>
        ))}
      </div>
    </div>
  );
}
