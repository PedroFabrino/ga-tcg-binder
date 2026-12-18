"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, Sparkles, Gem, Flame, RefreshCw, SlidersHorizontal, X } from "lucide-react";
import { PageHeader } from "@/components/common";
import { SkeletonGrid, EmptyState } from "@/components/Skeletons";
import { useToast } from "@/components/ToastProvider";
import CatalogCard, { type Edition } from "@/components/catalog/CatalogCard";
import CatalogKeywordFilter from "@/components/catalog/CatalogKeywordFilter";
import { ALL_ELEMENTS, ELEMENT_LABELS, getElementColor } from "@/lib/elements";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/lib/i18n";
import { useCatalogQuery } from "@/hooks/queries/use-catalog-queries";
import { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { invalidateCollectionQueries, invalidateWantlistQueries } from "@/lib/query-invalidation";

const ELEMENTS = ALL_ELEMENTS;
const CLASSES = ["WARRIOR", "MAGE", "TANK", "CLERIC", "ASSASSIN", "RANGER", "TAMER"];
const SETS = ["DOA", "FTC", "ALC", "MRC", "P24", "P23"];

function Chip({ active, onClick, children, color }: { active: boolean; onClick: () => void; children: React.ReactNode; color?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
        active ? "border-white/20 bg-white/[0.1] text-white" : "border-white/[0.06] text-slate-400 hover:border-white/[0.12] hover:text-slate-200"
      }`}
      style={active && color ? { borderColor: `${color}66`, background: `${color}1f`, color } : undefined}
    >
      {color && <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }}/>}
      {children}
    </button>
  );
}

export default function CatalogPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { filters, updateFilters, resetAllFilters } = useCatalogFilters();
  const {
    query,
    element,
    cardClass,
    setPrefix,
    lowPopOnly,
    staplesOnly,
    selectedKeywords,
    keywordsMatchMode,
  } = filters;

  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [syncing, setSyncing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(query);
    }, 250);
    return () => clearTimeout(handler);
  }, [query]);

  const { data, isLoading, isError, refetch, isFetching } = useCatalogQuery({
    userId: session?.user?.id,
    query: debouncedQuery,
    element,
    class: cardClass,
    setPrefix,
    lowPopOnly,
    staplesOnly,
    keywords: selectedKeywords,
    keywordsMatchMode,
  });

  const cards = data?.cards ?? [];
  const total = data?.total ?? 0;
  const loading = isLoading && cards.length === 0;
  const error = isError;

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/catalog/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxPages: 5 }),
      });
      const resData = await res.json();
      if (!resData.success) throw new Error(resData.error);
      showToast(`Catalog synced: ${resData.stats?.cardsSynced ?? 0} cards updated`, "success");
      refetch();
    } catch {
      showToast("Catalog sync failed. Try again in a moment.", "error");
    } finally {
      setSyncing(false);
    }
  };

  const handleAdd = async (ed: Edition, foil: boolean, name: string) => {
    try {
      const res = await fetch("/api/collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          editionId: ed.id,
          foil,
          quantity: 1,
          userId: session?.user?.id,
        }),
      });
      const resData = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(resData.error || t("catalog.loadError"));
      await invalidateCollectionQueries(queryClient);
      showToast(t("shortages.quickAddSuccess", { quantity: 1, cardName: `${foil ? "Foil " : ""}${name}` }), "success");
      return true;
    } catch (e: any) {
      showToast(e.message || t("catalog.loadError"), "error");
      return false;
    }
  };

  const handleAddWant = async (cardSlug: string) => {
    try {
      const res = await fetch("/api/wantlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardSlug, quantity: 1 }),
      });
      const resData = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(resData.error || t("catalog.wantlistAddError"));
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
  };

  const activeCount =
    [element, cardClass, setPrefix].filter(Boolean).length +
    (lowPopOnly ? 1 : 0) +
    (staplesOnly ? 1 : 0) +
    selectedKeywords.length;

  const filtersComponent = (
    <div className="space-y-5">
      <div>
        <p className="label-caps mb-2">{t("catalog.filterElements")}</p>
        <div className="flex flex-wrap gap-1.5">
          {ELEMENTS.map((e) => (
            <Chip
              key={e}
              active={element === e}
              onClick={() => updateFilters({ element: element === e ? null : e })}
              color={getElementColor(e)}
            >
              {ELEMENT_LABELS[e] || e}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="label-caps mb-2">{t("catalog.filterClasses")}</p>
        <div className="flex flex-wrap gap-1.5">
          {CLASSES.map((c) => (
            <Chip
              key={c}
              active={cardClass === c}
              onClick={() => updateFilters({ cardClass: cardClass === c ? null : c })}
            >
              {c.charAt(0) + c.slice(1).toLowerCase()}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="label-caps mb-2">Set</p>
        <div className="flex flex-wrap gap-1.5">
          {SETS.map((s) => (
            <Chip
              key={s}
              active={setPrefix === s}
              onClick={() => updateFilters({ setPrefix: setPrefix === s ? null : s })}
            >
              <span className="font-mono">{s}</span>
            </Chip>
          ))}
        </div>
      </div>
      <CatalogKeywordFilter
        selectedKeywords={selectedKeywords}
        onChangeKeywords={(kws) => updateFilters({ selectedKeywords: kws })}
        matchMode={keywordsMatchMode}
        onChangeMatchMode={(mode) => updateFilters({ keywordsMatchMode: mode })}
      />
      <label
        htmlFor="staples-switch"
        className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
          staplesOnly ? "border-amber-400/40 bg-amber-500/15 text-amber-200 shadow-[0_0_20px_-8px_rgba(245,158,11,0.6)]" : "border-white/[0.06] text-slate-400 hover:text-slate-200"
        }`}
      >
        <span className="flex items-center gap-2"><Flame className="h-3.5 w-3.5 text-amber-400" /> {t("fulfillment.staplesOnlyFilter")}</span>
        <Switch
          id="staples-switch"
          tone="gold"
          checked={staplesOnly}
          onCheckedChange={(checked) => updateFilters({ staplesOnly: checked })}
        />
      </label>
      <label
        htmlFor="lowpop-switch"
        className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
          lowPopOnly ? "border-amber-300/30 bg-amber-300/10 text-amber-200 shadow-[0_0_20px_-8px_rgba(232,201,103,0.6)]" : "border-white/[0.06] text-slate-400 hover:text-slate-200"
        }`}
      >
        <span className="flex items-center gap-2"><Gem className="h-3.5 w-3.5" /> Low population only</span>
        <Switch
          id="lowpop-switch"
          tone="gold"
          checked={lowPopOnly}
          onCheckedChange={(checked) => updateFilters({ lowPopOnly: checked })}
        />
      </label>
      {activeCount > 0 && (
        <Button variant="link" size="sm" onClick={resetAllFilters} className="px-0 text-slate-400 hover:text-white">Clear all filters</Button>
      )}
    </div>
  );

  return (
    <div className="pb-12">
      <PageHeader
        eyebrow={t("catalog.title")}
        title={t("catalog.title")}
        description={t("catalog.subtitle")}
        actions={
          <>
            <span className="rounded-full border border-white/[0.08] px-3 py-1.5 font-mono text-xs text-slate-300">{total.toLocaleString()} cards</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="text-slate-400 hover:text-white"
              aria-label={t("common.refresh")}
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin text-cyan-400" : ""}`} />
            </Button>
            <Button onClick={handleSync} disabled={syncing} variant="outline" className="relative overflow-hidden">
              <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin text-cyan-300" : ""}`}/>
              {syncing ? t("common.loading") : t("catalog.title")}
              {syncing && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-white/5">
                  <span className="sync-slide block h-full w-1/3 bg-cyan-400" />
                </span>
              )}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-2xl glass p-5">{filtersComponent}</div>
        </aside>

        <div className="min-w-0 space-y-5">
          <div className="flex gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-xl glass px-3 focus-within:border-cyan-400/30">
              <Search className="h-4 w-4 text-slate-500" />
              <input
                value={query}
                onChange={(e) => updateFilters({ query: e.target.value })}
                placeholder={t("catalog.searchPlaceholder")}
                aria-label={t("catalog.searchPlaceholder")}
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
              />
              {query && (
                <button
                  onClick={() => updateFilters({ query: "" })}
                  aria-label={t("collection.clearFilterAria")}
                  className="text-slate-500 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button onClick={() => setShowFilters((v) => !v)} variant="outline" className="lg:hidden" aria-expanded={showFilters}>
              <SlidersHorizontal className="h-4 w-4" />
              {activeCount > 0 && <span className="font-mono text-xs">{activeCount}</span>}
            </Button>
          </div>

          {showFilters && <div className="rounded-2xl glass p-5 lg:hidden animate-fade-in">{filtersComponent}</div>}

          {loading ? (
            <SkeletonGrid count={8}/>
          ) : error ? (
            <EmptyState icon={Sparkles} title={t("catalog.loadError")} action={<Button onClick={() => refetch()} variant="outline">{t("common.refresh")}</Button>} />
          ) : cards.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title={t("catalog.noResults")}
              description="Try a different name or clear some filters. If the catalog looks empty, run a sync."
              action={activeCount > 0 ? <Button onClick={resetAllFilters} variant="outline">Clear filters</Button> : <Button onClick={handleSync} variant="outline">Sync Catalog</Button>}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {cards.map((card) => (
                <CatalogCard
                  key={card.slug}
                  card={card}
                  onAdd={(ed, foil) => handleAdd(ed, foil, card.name)}
                  onAddWant={() => handleAddWant(card.slug)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
