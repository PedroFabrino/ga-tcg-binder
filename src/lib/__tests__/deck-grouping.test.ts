import { describe, expect, it } from "vitest";
import { groupDeckCards, isDeckGroupMode } from "../deck-grouping";

const cards = [
  { cardName: "Fireball", type: "ACTION", element: "FIRE", costReserve: 3 },
  { cardName: "Gust", type: "ATTACK", element: "WIND", costReserve: 1 },
  { cardName: "Big Spell", type: "ACTION", element: "FIRE", costReserve: 9 },
  { cardName: "Mystery", type: null, element: null, costReserve: null },
];

describe("groupDeckCards", () => {
  it("keeps one group with no grouping", () => {
    expect(groupDeckCards(cards, "none")).toEqual([{ key: "all", cards }]);
  });

  it("groups by type and element alphabetically, unknowns last", () => {
    expect(groupDeckCards(cards, "type").map((g) => [g.key, g.cards.length])).toEqual([["ACTION", 2], ["ATTACK", 1], ["—", 1]]);
    expect(groupDeckCards(cards, "element").map((g) => g.key)).toEqual(["FIRE", "WIND", "—"]);
  });

  it("groups by cost numerically with 6+ together", () => {
    expect(groupDeckCards(cards, "cost").map((g) => g.key)).toEqual(["1", "3", "6", "—"]);
  });

  it("recognises valid modes", () => {
    expect(isDeckGroupMode("cost")).toBe(true);
    expect(isDeckGroupMode("rarity")).toBe(false);
  });
});
