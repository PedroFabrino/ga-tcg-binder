import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "@/db/test-utils";
import { cardEditions, cards, deckCards, decks, users } from "@/db/schema";
import { saveDeckCardListForUser } from "../deck-card-list";
import {
  DeckNotFoundError,
  DeckRuleViolationError,
  DeckUnresolvedCardsError,
  DeckVersionConflictError,
} from "../deck-errors";

async function seed() {
  const { db } = await createTestDb();
  await db.insert(users).values([
    { id: "owner", friendCode: "GA-LIST01" },
    { id: "other", friendCode: "GA-LIST02" },
  ]);
  await db.insert(cards).values([
    { slug: "silvie", name: "Silvie", element: "WIND", class: "TAMER", type: "CHAMPION", level: 0 },
    { slug: "fireball", name: "Fireball", element: "FIRE", class: "MAGE", type: "ACTION" },
    { slug: "dispel", name: "Dispel", element: "NORM", class: "MAGE", type: "ACTION" },
  ]);
  await db.insert(cardEditions).values({
    id: "fireball-alt",
    cardSlug: "fireball",
    setPrefix: "DOA",
    setName: "Dawn of Ashes",
    collectorNumber: "010",
    rarity: 1,
    imageUrl: "https://img/fireball.jpg",
  });
  await db.insert(decks).values({ id: "d1", userId: "owner", name: "List" });
  return db;
}

describe("saveDeckCardListForUser", () => {
  it("replaces the list, merges repeats, keeps printings and bumps the version", async () => {
    const db = await seed();

    const result = await saveDeckCardListForUser("owner", "d1", {
      baseVersion: 0,
      cards: [
        { cardSlug: "silvie", zone: "material", quantity: 1 },
        { cardSlug: "fireball", zone: "main", quantity: 2, assignedEditionId: "fireball-alt" },
        { cardSlug: "fireball", zone: "main", quantity: 1 },
        { cardSlug: "fireball", zone: "side", quantity: 1 },
      ],
    }, db);

    expect(result.cardsVersion).toBe(1);
    expect(result.warnings.map((w) => w.code)).toEqual(["mainBelowMinimum"]);
    const rows = await db.select().from(deckCards).where(eq(deckCards.deckId, "d1"));
    expect(rows.map((r) => [r.zone, r.cardSlug, r.quantity, r.assignedEditionId]).sort()).toEqual([
      ["main", "fireball", 3, "fireball-alt"],
      ["material", "silvie", 1, null],
      ["side", "fireball", 1, null],
    ]);
    const [deck] = await db.select().from(decks).where(eq(decks.id, "d1"));
    expect(deck.cardsVersion).toBe(1);
  });

  it("rejects a stale version without writing", async () => {
    const db = await seed();
    await saveDeckCardListForUser("owner", "d1", { baseVersion: 0, cards: [{ cardSlug: "dispel", zone: "main", quantity: 1 }] }, db);

    const stale = saveDeckCardListForUser("owner", "d1", { baseVersion: 0, cards: [] }, db);
    await expect(stale).rejects.toBeInstanceOf(DeckVersionConflictError);
    await expect(stale).rejects.toMatchObject({ currentVersion: 1 });
    expect(await db.select().from(deckCards)).toHaveLength(1);
  });

  it("rejects unknown slugs, the copy limit, and other users' decks", async () => {
    const db = await seed();

    await expect(saveDeckCardListForUser("owner", "d1", { baseVersion: 0, cards: [{ cardSlug: "nope", zone: "main", quantity: 1 }] }, db))
      .rejects.toBeInstanceOf(DeckUnresolvedCardsError);
    await expect(saveDeckCardListForUser("owner", "d1", {
      baseVersion: 0,
      cards: [{ cardSlug: "fireball", zone: "main", quantity: 3 }, { cardSlug: "fireball", zone: "main", quantity: 2 }],
    }, db)).rejects.toBeInstanceOf(DeckRuleViolationError);
    await expect(saveDeckCardListForUser("other", "d1", { baseVersion: 0, cards: [] }, db))
      .rejects.toBeInstanceOf(DeckNotFoundError);
    expect(await db.select().from(deckCards)).toEqual([]);
  });
});
