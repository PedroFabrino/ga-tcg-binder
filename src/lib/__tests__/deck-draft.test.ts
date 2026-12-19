import { describe, expect, it } from "vitest";
import {
  deckCardsToDraft,
  deckDraftReducer,
  draftToSavePayload,
  parseQuantityPrefix,
  roomFor,
  type DeckDraft,
  type DraftCardInfo,
} from "../deck-draft";

const fireball: DraftCardInfo = { cardSlug: "fireball", cardName: "Fireball", type: "ACTION" };
const empty: DeckDraft = { cards: [], baseVersion: 2, dirty: false };

function run(draft: DeckDraft, ...actions: Parameters<typeof deckDraftReducer>[1][]): DeckDraft {
  return actions.reduce(deckDraftReducer, draft);
}

describe("deckDraftReducer", () => {
  it("walks a full edit: add, adjust, move, remove, then reset", () => {
    let draft = run(empty, { type: "add", card: fireball, zone: "main", quantity: 2 });
    expect(draft.dirty).toBe(true);
    draft = run(draft, { type: "adjust", cardSlug: "fireball", zone: "main", delta: 1 });
    expect(draft.cards).toEqual([expect.objectContaining({ zone: "main", quantity: 3 })]);

    draft = run(draft, { type: "move", cardSlug: "fireball", from: "main", to: "side" });
    expect(draft.cards).toEqual([expect.objectContaining({ zone: "side", quantity: 3 })]);

    draft = run(draft, { type: "adjust", cardSlug: "fireball", zone: "side", delta: -3 });
    expect(draft.cards).toEqual([]);

    draft = run(draft, { type: "add", card: fireball, zone: "side", quantity: 1 }, { type: "remove", cardSlug: "fireball", zone: "side" });
    expect(draft.cards).toEqual([]);

    draft = run(draft, { type: "reset", cards: [{ ...fireball, zone: "main", quantity: 1 }], baseVersion: 3 });
    expect(draft).toEqual({ cards: [expect.objectContaining({ quantity: 1 })], baseVersion: 3, dirty: false });
  });

  it("never lets the Main Deck pass 4 copies", () => {
    let draft = run(empty, { type: "add", card: fireball, zone: "main", quantity: 6 });
    expect(draft.cards[0].quantity).toBe(4);
    const capped = run(draft, { type: "adjust", cardSlug: "fireball", zone: "main", delta: 1 });
    expect(capped).toBe(draft);

    draft = run(draft, { type: "add", card: fireball, zone: "side", quantity: 2 });
    const blockedMove = run(draft, { type: "move", cardSlug: "fireball", from: "side", to: "main" });
    expect(blockedMove).toBe(draft);
    expect(roomFor(draft.cards, "fireball", "main")).toBe(0);
    expect(roomFor(draft.cards, "fireball", "side")).toBe(Number.POSITIVE_INFINITY);
  });

  it("merges a moved card into an existing row in the target zone", () => {
    const draft = run(
      empty,
      { type: "add", card: fireball, zone: "main", quantity: 2 },
      { type: "add", card: fireball, zone: "side", quantity: 1 },
      { type: "move", cardSlug: "fireball", from: "side", to: "main" }
    );
    expect(draft.cards).toEqual([expect.objectContaining({ zone: "main", quantity: 3 })]);
  });

  it("ignores actions on cards that are not there and keeps the same object", () => {
    expect(run(empty, { type: "adjust", cardSlug: "nope", zone: "main", delta: 1 })).toBe(empty);
    expect(run(empty, { type: "move", cardSlug: "nope", from: "main", to: "side" })).toBe(empty);
  });

  it("rebases onto a newer version without touching the cards", () => {
    const draft = run(empty, { type: "add", card: fireball, zone: "main", quantity: 1 }, { type: "rebase", baseVersion: 9 });
    expect(draft).toMatchObject({ baseVersion: 9, dirty: true });
    expect(draftToSavePayload(draft)).toEqual({
      baseVersion: 9,
      cards: [{ cardSlug: "fireball", zone: "main", quantity: 1, assignedEditionId: null }],
    });
  });
});

describe("parseQuantityPrefix", () => {
  it.each([
    ["3 Fireball", { quantity: 3, query: "Fireball" }],
    ["2x Dispel", { quantity: 2, query: "Dispel" }],
    ["Fireball", { quantity: 1, query: "Fireball" }],
    ["  0 Fireball", { quantity: 1, query: "Fireball" }],
  ])("%s", (input, expected) => {
    expect(parseQuantityPrefix(input)).toEqual(expected);
  });
});

describe("deckCardsToDraft", () => {
  it("flattens the detail zones and keeps the fields the editor needs", () => {
    const draft = deckCardsToDraft({
      material: [{ cardSlug: "guo-jia", cardName: "Guo Jia", quantity: 1, type: "CHAMPION", level: 0 }],
      main: [{ cardSlug: "fireball", cardName: null, quantity: 4, assignedEditionId: "e1" }],
      side: [{ cardSlug: "fatestone", cardName: "Fatestone", quantity: 1, backFace: { name: "Seiryuu", imageUrl: "b.jpg" } }],
    });
    expect(draft).toHaveLength(3);
    expect(draft[0]).toMatchObject({ zone: "material", level: 0, type: "CHAMPION" });
    expect(draft[1]).toMatchObject({ zone: "main", cardName: "fireball", assignedEditionId: "e1" });
    expect(draft[2].backFace).toEqual({ name: "Seiryuu", imageUrl: "b.jpg" });
  });
});
