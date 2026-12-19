"use client";

import { useEffect, useState } from "react";

export interface CardSuggestionView {
  slug: string;
  name: string;
  element: string;
  type: string;
  costReserve: number | null;
  costMemory: number | null;
  level: number | null;
  imageUrl: string | null;
  backFace: { name: string; imageUrl: string } | null;
  owned: number;
}

const DEBOUNCE_MS = 200;
const MIN_QUERY_LENGTH = 2;

/** Debounced catalog autocomplete for the deck editor's search box. */
export function useCardSuggest(query: string, limit = 10) {
  const [results, setResults] = useState<CardSuggestionView[]>([]);
  const [loading, setLoading] = useState(false);
  const clean = query.trim();

  useEffect(() => {
    if (clean.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/catalog/suggest?q=${encodeURIComponent(clean)}&limit=${limit}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error(`suggest returned ${res.status}`);
        const data = await res.json();
        setResults(Array.isArray(data?.cards) ? data.cards : []);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        console.warn("[deck editor] Card search failed:", err);
        setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [clean, limit]);

  return { results, loading };
}
