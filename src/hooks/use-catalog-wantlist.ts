"use client";

import { useCallback } from "react";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ToastProvider";
import { useTranslation } from "@/lib/i18n";
import { useSettingsQuery } from "@/hooks/queries/use-settings-queries";
import { settingsKeys } from "@/lib/query-keys";
import { invalidateWantlistQueries } from "@/lib/query-invalidation";
import {
  isWantlistAddMode,
  wantTargetForChoice,
  type WantlistAddChoice,
  type WantlistAddMode,
} from "@/lib/wantlist-add-mode";

export interface CatalogWantRequest {
  cardSlug: string;
  selectedEditionId: string;
  choice: WantlistAddChoice;
  /** Save the choice as the user's wantlist add mode so the prompt is skipped next time. */
  alwaysUse: boolean;
}

/** The catalog's "Add to wantlist" flow: the user's saved mode plus the add action. */
export function useCatalogWantlist() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: mode = "ask" } = useSettingsQuery<WantlistAddMode>({
    userId: session?.user?.id ?? null,
    select: (data) => (isWantlistAddMode(data.user?.wantlistAddMode) ? data.user.wantlistAddMode : "ask"),
  });

  const saveMode = useCallback(
    async (choice: WantlistAddChoice) => {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wantlistAddMode: choice }),
      });
      if (!res.ok) {
        console.warn("[catalog] saving wantlist add mode failed", res.status);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: settingsKeys.all });
    },
    [queryClient]
  );

  const addWant = useCallback(
    async ({ cardSlug, selectedEditionId, choice, alwaysUse }: CatalogWantRequest) => {
      try {
        const res = await fetch("/api/wantlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cardSlug, quantity: 1, ...wantTargetForChoice(choice, selectedEditionId) }),
        });
        const resData = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(resData.error || t("catalog.wantlistAddError"));
        if (alwaysUse) await saveMode(choice);
        await invalidateWantlistQueries(queryClient);
        showToast(
          t("catalog.wantlistAddSuccess", { cardName: resData.cardName, quantity: resData.desiredQuantity }),
          "success"
        );
        return true;
      } catch (e: unknown) {
        console.warn("[catalog] add to wantlist failed", e);
        showToast(t("catalog.wantlistAddError"), "error");
        return false;
      }
    },
    [queryClient, saveMode, showToast, t]
  );

  return { mode, addWant };
}
