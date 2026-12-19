import type { TranslationKey } from "@ga/contracts";
import type { DeckRuleIssue } from "./deck-rules";

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

interface DeckSaveErrorBody {
  error?: string;
  code?: string;
  cardNames?: string[];
  issues?: DeckRuleIssue[];
}

/** Turns a failed deck save response body into a message for the user. */
export function deckSaveErrorMessage(body: unknown, t: Translate, fallback: string): string {
  const data = (body && typeof body === "object" ? body : {}) as DeckSaveErrorBody;
  if (data.code === "unresolvedCards" && data.cardNames?.length) {
    return t("decks.saveErrorUnresolvedCards", { names: data.cardNames.join(", ") });
  }
  const copyLimit = data.issues?.find((i) => i.code === "mainCopyLimit");
  if (data.code === "ruleViolation" && copyLimit) {
    return t("decks.saveErrorCopyLimit", { limit: copyLimit.limit, names: copyLimit.cardNames.join(", ") });
  }
  return data.error || fallback;
}
