"use client";

import {
  Check,
  Copy,
  Crown,
  Image as ImageIcon,
  ListChecks,
  Pencil,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";

export interface DeckDetailHeaderProps {
  deckName: string;
  champion?: string | null;
  hasDeck: boolean;
  mainCount: number;
  materialCount: number;
  sideCount: number;
  isFetching: boolean;
  advisorAllowed: boolean;
  showAdvisor: boolean;
  copied: boolean;
  copiedShortages: boolean;
  hasShortagesToExport: boolean;
  onRefresh: () => void;
  onToggleAdvisor: () => void;
  onEdit: () => void;
  /** Opens the in-place list editor; omitted while it is already open. */
  onEditList?: () => void;
  onCopyOmnidex: () => void;
  onCopyShortagesOmnidex: () => void;
  onOpenExportImage: () => void;
  onDelete: () => void;
}

export default function DeckDetailHeader({
  deckName,
  champion,
  hasDeck,
  mainCount,
  materialCount,
  sideCount,
  isFetching,
  advisorAllowed,
  showAdvisor,
  copied,
  copiedShortages,
  hasShortagesToExport,
  onRefresh,
  onToggleAdvisor,
  onEdit,
  onEditList,
  onCopyOmnidex,
  onCopyShortagesOmnidex,
  onOpenExportImage,
  onDelete,
}: DeckDetailHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-in">
      <div>
        {champion && (
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
            <Crown className="h-3.5 w-3.5" /> {champion}
          </p>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {deckName}
        </h1>
        {hasDeck && (
          <p className="mt-1 text-xs text-slate-400">
            {mainCount} main · {materialCount} material · {sideCount} sideboard
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          className="gap-1.5 text-xs text-slate-400 hover:text-slate-200"
          title="Refresh"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
        </Button>
        {advisorAllowed && (
          <Button
            onClick={onToggleAdvisor}
            size="sm"
            variant={showAdvisor ? "default" : "outline"}
            className={
              showAdvisor
                ? "bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold"
                : "border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
            }
          >
            <Sparkles className="h-4 w-4 mr-1.5" />
            {t("advisor.tabAdvisor")}
          </Button>
        )}
        {onEditList && (
          <Button onClick={onEditList} size="sm" disabled={!hasDeck} className="bg-cyan-500/90 text-slate-950 hover:bg-cyan-400">
            <ListChecks className="h-4 w-4" /> {t("decks.editList")}
          </Button>
        )}
        <Button onClick={onEdit} size="sm" variant="outline">
          <Pencil className="h-4 w-4" /> {t("decks.editDeck")}
        </Button>
        <Button onClick={onCopyOmnidex} size="sm" variant="outline">
          {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-slate-400" />}
          {copied ? t("decks.copied") : t("decks.copyOmnidex")}
        </Button>
        <Button
          onClick={onCopyShortagesOmnidex}
          size="sm"
          variant="outline"
          disabled={!hasShortagesToExport}
          title={!hasShortagesToExport ? t("decks.noShortagesToExport") : t("decks.copyShortagesOmnidex")}
        >
          {copiedShortages ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-rose-400" />}
          {copiedShortages ? t("decks.copied") : t("decks.copyShortagesOmnidex")}
        </Button>
        <Button
          onClick={onOpenExportImage}
          size="sm"
          variant="outline"
          disabled={!hasShortagesToExport}
          title={!hasShortagesToExport ? t("decks.noShortagesToExport") : t("shortages.exportImageBtn")}
        >
          <ImageIcon className="h-4 w-4 text-cyan-400" />
          {t("shortages.exportImageBtn")}
        </Button>
        <Button
          onClick={onDelete}
          size="sm"
          variant="ghost"
          className="text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
