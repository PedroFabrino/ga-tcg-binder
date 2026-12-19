"use client";

import { useEffect, useState } from "react";
import { isDeckGroupMode, type DeckGroupMode } from "@/lib/deck-grouping";

const STORAGE_KEY = "ga_deck_group_mode";

/** The Main Deck grouping, remembered per browser. */
export function useDeckGroupMode(): [DeckGroupMode, (mode: DeckGroupMode) => void] {
  const [mode, setMode] = useState<DeckGroupMode>("none");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isDeckGroupMode(saved)) setMode(saved);
    } catch (err) {
      console.warn("[decks] Could not read the saved grouping:", err);
    }
  }, []);

  const update = (next: DeckGroupMode) => {
    setMode(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (err) {
      console.warn("[decks] Could not save the grouping:", err);
    }
  };

  return [mode, update];
}
