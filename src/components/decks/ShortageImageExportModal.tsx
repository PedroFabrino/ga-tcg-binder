"use client";

import { useMemo, useState } from "react";
import { Download, Image as ImageIcon, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ToastProvider";
import { useTranslation } from "@/lib/i18n";
import type { AggregatedShortageCard, CardShortageDetail } from "@/services/shortage";
import {
  chunkIntoGridPages,
  renderShortageGridPageToPng,
  selectAggregatedShortageExportCards,
  selectDeckShortageExportCards,
  type ExportDeckScope,
  type ExportShortageType,
} from "@/lib/shortage-image-export";

type ShortageImageExportModalProps =
  | {
      mode: "aggregated";
      cards: AggregatedShortageCard[];
      onClose: () => void;
    }
  | {
      mode: "deck";
      deckName: string;
      items: CardShortageDetail[];
      onClose: () => void;
    };

function slugifyFilePart(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "deck";
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ShortageImageExportModal(props: ShortageImageExportModalProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [deckScope, setDeckScope] = useState<ExportDeckScope>("all");
  const [shortageType, setShortageType] = useState<ExportShortageType>("all");
  const [exporting, setExporting] = useState(false);

  const exportCards = useMemo(() => {
    if (props.mode === "aggregated") {
      return selectAggregatedShortageExportCards(props.cards, { deckScope, shortageType });
    }
    return selectDeckShortageExportCards(props.items, { shortageType });
  }, [props, deckScope, shortageType]);

  const pages = useMemo(() => chunkIntoGridPages(exportCards), [exportCards]);

  const handleDownload = async () => {
    if (pages.length === 0 || exporting) return;
    setExporting(true);
    try {
      const baseName =
        props.mode === "deck"
          ? `${slugifyFilePart(props.deckName)}-shortages`
          : `shortages-${deckScope}-${shortageType}`;

      for (let i = 0; i < pages.length; i++) {
        const blob = await renderShortageGridPageToPng(pages[i]);
        const filename =
          pages.length === 1 ? `${baseName}.png` : `${baseName}-page-${i + 1}.png`;
        triggerBlobDownload(blob, filename);
      }
      showToast(t("shortages.exportImageSuccess", { pages: pages.length }), "success");
      props.onClose();
    } catch (err) {
      console.warn("[ShortageImageExportModal] Failed to export PNG:", err);
      showToast(t("shortages.exportImageError"), "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortage-export-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d1220] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/20">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 id="shortage-export-title" className="text-base font-semibold text-white">
                {t("shortages.exportImageTitle")}
              </h2>
              <p className="text-xs text-slate-400">{t("shortages.exportImageSubtitle")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={props.onClose}
            aria-label={t("common.close")}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {props.mode === "aggregated" && (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-300">
                {t("shortages.exportImageDeckScopeLabel")}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDeckScope("all")}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                    deckScope === "all"
                      ? "border-cyan-400 bg-cyan-500/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {t("shortages.exportImageAllDecks")}
                </button>
                <button
                  type="button"
                  onClick={() => setDeckScope("competitive")}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                    deckScope === "competitive"
                      ? "border-cyan-400 bg-cyan-500/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {t("shortages.exportImageCompetitiveOnly")}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">
              {t("shortages.exportImageTypeLabel")}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShortageType("all")}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                  shortageType === "all"
                    ? "border-cyan-400 bg-cyan-500/20 text-white"
                    : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                }`}
              >
                {t("shortages.exportImageAllShortages")}
              </button>
              <button
                type="button"
                onClick={() => setShortageType("hard")}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                  shortageType === "hard"
                    ? "border-rose-400 bg-rose-500/20 text-white"
                    : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                }`}
              >
                {t("shortages.exportImageHardOnly")}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-xs">
            {exportCards.length > 0 ? (
              <span className="text-slate-200">
                {t("shortages.exportImageSummary", {
                  cards: exportCards.length,
                  pages: pages.length,
                })}
              </span>
            ) : (
              <span className="text-amber-300">{t("shortages.exportImageEmpty")}</span>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={props.onClose} disabled={exporting}>
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            onClick={handleDownload}
            disabled={exportCards.length === 0 || exporting}
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exporting ? t("shortages.exportImageDownloading") : t("shortages.exportImageDownload")}
          </Button>
        </div>
      </div>
    </div>
  );
}
