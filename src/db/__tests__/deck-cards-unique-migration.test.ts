import { describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-utils";
import { cards, deckCards, decks, users } from "@/db/schema";
import { DECK_CARDS_UNIQUE_INDEX, migrateDeckCardsUniqueZone } from "../deck-cards-unique-migration";

describe("migrateDeckCardsUniqueZone", () => {
  it("merges duplicate rows, keeps other zones apart, and adds the unique index", async () => {
    const { db, client } = await createTestDb();
    await client.execute(`DROP INDEX \`${DECK_CARDS_UNIQUE_INDEX}\`;`);
    await db.insert(users).values({ id: "u1", friendCode: "GA-UNIQ01" });
    await db.insert(decks).values({ id: "d1", userId: "u1", name: "Dupes" });
    await db.insert(cards).values({ slug: "fireball", name: "Fireball", element: "FIRE", class: "MAGE", type: "ACTION" });
    await db.insert(deckCards).values([
      { id: "a", deckId: "d1", cardSlug: "fireball", zone: "main", quantity: 2 },
      { id: "b", deckId: "d1", cardSlug: "fireball", zone: "main", quantity: 1 },
      { id: "c", deckId: "d1", cardSlug: "fireball", zone: "side", quantity: 1 },
    ]);

    await migrateDeckCardsUniqueZone(client);
    await migrateDeckCardsUniqueZone(client);

    const rows = await db.select().from(deckCards);
    expect(rows.map((r) => [r.id, r.zone, r.quantity]).sort()).toEqual([
      ["a", "main", 3],
      ["c", "side", 1],
    ]);
    await expect(
      db.insert(deckCards).values({ id: "d", deckId: "d1", cardSlug: "fireball", zone: "main", quantity: 1 })
    ).rejects.toThrow();
  });
});
