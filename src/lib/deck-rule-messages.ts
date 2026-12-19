import type { TranslationKey } from "@ga/contracts";
import type { DeckRuleCode, DeckRuleIssue } from "./deck-rules";

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

const MESSAGE_KEYS: Record<DeckRuleCode, TranslationKey> = {
  mainCopyLimit: "decks.ruleMainCopyLimit",
  mainBelowMinimum: "decks.ruleMainBelowMinimum",
  mainPlusSideCopyLimit: "decks.ruleMainPlusSideCopyLimit",
  materialAboveMaximum: "decks.ruleMaterialAboveMaximum",
  materialDuplicate: "decks.ruleMaterialDuplicate",
  materialNoChampion: "decks.ruleMaterialNoChampion",
  sideAboveCardLimit: "decks.ruleSideAboveCardLimit",
  sideAbovePointLimit: "decks.ruleSideAbovePointLimit",
};

/** A sentence for the user describing one deck rule issue. */
export function deckRuleMessage(issue: DeckRuleIssue, t: Translate): string {
  return t(MESSAGE_KEYS[issue.code], {
    actual: issue.actual,
    limit: issue.limit,
    names: issue.cardNames.join(", "),
  });
}
