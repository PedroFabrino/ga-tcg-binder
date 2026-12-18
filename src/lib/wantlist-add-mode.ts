/**
 * What the catalog's "Add to wantlist" button saves.
 * - `ask`: prompt each time (default)
 * - `any`: any printing, either finish
 * - `printing_normal` / `printing_foil`: the printing selected on the card, in that finish
 */
export const WANTLIST_ADD_MODES = ["ask", "any", "printing_normal", "printing_foil"] as const;
export type WantlistAddMode = (typeof WANTLIST_ADD_MODES)[number];
export type WantlistAddChoice = Exclude<WantlistAddMode, "ask">;

export function isWantlistAddMode(value: unknown): value is WantlistAddMode {
  return typeof value === "string" && (WANTLIST_ADD_MODES as readonly string[]).includes(value);
}

/** Maps a choice and the card's selected printing to the wantlist entry to save. */
export function wantTargetForChoice(
  choice: WantlistAddChoice,
  selectedEditionId: string
): { editionId: string | null; foil: boolean | null } {
  if (choice === "any") return { editionId: null, foil: null };
  return { editionId: selectedEditionId, foil: choice === "printing_foil" };
}
