import { describe, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { upsertCatalogCard } from "@/db/repositories/catalog-repository";
import { createTestDb } from "@/db/test-utils";
import { cardEditionFaces, cardEditions, cards, deckCards, decks, users } from "@/db/schema";
import {
  createDeckService,
  DeckNotFoundError,
  DeckValidationError,
  DeckRuleViolationError,
  DeckUnresolvedCardsError,
  deleteDeckForUser,
  getDeckDetailService,
  updateDeckForUser,
  updateDeckService,
} from "./deck";

// No test may reach the official API: lists resolve against the test catalog or a fake fetcher.
vi.mock("@/services/catalog-sync", () => ({ syncSingleCardFromApi: vi.fn(async () => null) }));

type TestDb = Awaited<ReturnType<typeof createTestDb>>["db"];

/** Stands in for the official API: every name it is asked for becomes a catalog card. */
function fakeApi(db: TestDb, known?: string[]) {
  return vi.fn(async (name: string) => {
    if (known && !known.includes(name)) return null;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await upsertCatalogCard({ slug, name, element: "NORM", class: "ALL", type: "ACTION" }, db);
    return { cardSlug: slug, editionId: `${slug}-ed` };
  });
}

const user = {
  id: "deck-service-user",
  name: "Deck Service User",
  email: "deck-service@example.com",
  friendCode: "GA-DECK01",
  lowPopThreshold: 1000,
};

describe("deck service", () => {
  it("creates an Omnidex deck, fetching cards the catalog lacks", async () => {
    const { db } = await createTestDb();
    await db.insert(users).values(user);
    const api = fakeApi(db);

    const { id } = await createDeckService(user.id, {
      name: "  Slime &amp; Swarm  ",
      champion: "  Silvie  ",
      omnidexText: "# Material Deck\n1 Silvie\n# Main Deck\n4 Rousing Slime",
    }, db, api);

    const [deck] = await db.select().from(decks).where(eq(decks.id, id));
    const deckCardRows = await db.select().from(deckCards).where(eq(deckCards.deckId, id));
    const [slime] = await db.select().from(cards).where(eq(cards.slug, "rousing-slime"));

    expect(deck).toMatchObject({
      userId: user.id,
      name: "Slime & Swarm",
      champion: "Silvie",
      format: "standard",
      section: "4fun",
      priority: 0,
    });
    expect(deckCardRows).toEqual(expect.arrayContaining([
      expect.objectContaining({ cardSlug: "silvie", zone: "material", quantity: 1 }),
      expect.objectContaining({ cardSlug: "rousing-slime", zone: "main", quantity: 4 }),
    ]));
    expect(slime).toMatchObject({ name: "Rousing Slime" });
    expect(api).toHaveBeenCalledTimes(2);
  });

  it("rejects a list with unknown names, saves nothing, and creates no placeholder cards", async () => {
    const { db } = await createTestDb();
    await db.insert(users).values(user);

    const attempt = createDeckService(user.id, {
      name: "Typos",
      omnidexText: "# Main Deck\n4 Fireball\n2 Firebal\n1 Not A Card",
    }, db, fakeApi(db, ["Fireball"]));

    await expect(attempt).rejects.toBeInstanceOf(DeckUnresolvedCardsError);
    await expect(attempt).rejects.toMatchObject({ cardNames: ["Firebal", "Not A Card"] });
    expect(await db.select().from(decks)).toEqual([]);
    expect(await db.select().from(cards).where(eq(cards.type, "UNKNOWN"))).toEqual([]);
  });

  it("blocks more than 4 copies of a card in the Main Deck, counting repeated lines", async () => {
    const { db } = await createTestDb();
    await db.insert(users).values(user);

    const attempt = createDeckService(user.id, {
      name: "Too many",
      omnidexText: "# Main Deck\n3 Fireball\n2 Fireball\n# Sideboard\n4 Dispel",
    }, db, fakeApi(db));

    await expect(attempt).rejects.toBeInstanceOf(DeckRuleViolationError);
    await expect(attempt).rejects.toMatchObject({
      issues: [expect.objectContaining({ code: "mainCopyLimit", cardNames: ["Fireball"], actual: 5 })],
    });
    expect(await db.select().from(decks)).toEqual([]);
  });

  it("merges repeated lines and returns rule warnings without blocking the save", async () => {
    const { db } = await createTestDb();
    await db.insert(users).values(user);

    const { id, warnings } = await createDeckService(user.id, {
      name: "Under construction",
      omnidexText: "# Main Deck\n2 Fireball\n2 Fireball",
    }, db, fakeApi(db));

    const rows = await db.select().from(deckCards).where(eq(deckCards.deckId, id));
    expect(rows).toEqual([expect.objectContaining({ cardSlug: "fireball", quantity: 4 })]);
    expect(warnings).toEqual([expect.objectContaining({ code: "mainBelowMinimum", actual: 4, limit: 60 })]);
  });

  it("updates and deletes an existing deck", async () => {
    const { db } = await createTestDb();
    await db.insert(users).values(user);
    await db.insert(decks).values({
      id: "deck-to-update",
      userId: user.id,
      name: "Original",
      format: "standard",
    });

    await updateDeckService("deck-to-update", { name: "Updated", format: "casual" }, db);
    const [updatedDeck] = await db.select().from(decks).where(eq(decks.id, "deck-to-update"));
    expect(updatedDeck?.name).toBe("Updated");
    expect(updatedDeck?.format).toBe("casual");

    // In-place replacement with omnidexText
    await updateDeckService(
      "deck-to-update",
      {
        name: "New Deck Name",
        champion: "Lorraine",
        omnidexText: "# Material Deck\n1 Lorraine\n# Main Deck\n2 Fireball",
      },
      db,
      fakeApi(db)
    );

    const [reloadedDeck] = await db.select().from(decks).where(eq(decks.id, "deck-to-update"));
    expect(reloadedDeck?.name).toBe("New Deck Name");
    expect(reloadedDeck?.champion).toBe("Lorraine");

    const newCards = await db.select().from(deckCards).where(eq(deckCards.deckId, "deck-to-update"));
    expect(newCards).toHaveLength(2);
    expect(newCards.find((c) => c.zone === "material")?.cardSlug).toBe("lorraine");
    expect(newCards.find((c) => c.zone === "main")?.quantity).toBe(2);

    await deleteDeckForUser(user.id, "deck-to-update", db);

    const [deletedDeck] = await db.select().from(decks).where(eq(decks.id, "deck-to-update"));
    expect(deletedDeck).toBeUndefined();
  });

  it("reports validation and missing-deck errors", async () => {
    const { db } = await createTestDb();

    await expect(createDeckService(user.id, { name: "  " }, db))
      .rejects.toBeInstanceOf(DeckValidationError);
    await expect(updateDeckService("missing", {}, db))
      .rejects.toBeInstanceOf(DeckNotFoundError);
    await expect(deleteDeckForUser(user.id, "missing", db))
      .rejects.toBeInstanceOf(DeckNotFoundError);
  });

  it("only lets a deck's owner update or delete it", async () => {
    const { db } = await createTestDb();
    await db.insert(users).values([user, { id: "intruder", friendCode: "GA-INTRU1" }]);
    await db.insert(decks).values({ id: "owned", userId: user.id, name: "Mine" });

    await expect(updateDeckForUser("intruder", "owned", { name: "Hacked" }, db))
      .rejects.toBeInstanceOf(DeckNotFoundError);
    await expect(deleteDeckForUser("intruder", "owned", db))
      .rejects.toBeInstanceOf(DeckNotFoundError);

    const [deck] = await db.select().from(decks).where(eq(decks.id, "owned"));
    expect(deck?.name).toBe("Mine");

    await updateDeckForUser(user.id, "owned", { name: "Still mine" }, db);
    const [renamed] = await db.select().from(decks).where(eq(decks.id, "owned"));
    expect(renamed?.name).toBe("Still mine");
  });

  it("leaves the deck untouched when an update's list is rejected", async () => {
    const { db } = await createTestDb();
    await db.insert(users).values(user);
    const { id } = await createDeckService(user.id, {
      name: "Stable",
      omnidexText: "# Main Deck\n4 Fireball",
    }, db, fakeApi(db));

    await expect(updateDeckService(id, { name: "Renamed", omnidexText: "# Main Deck\n4 Nope" }, db, fakeApi(db, [])))
      .rejects.toBeInstanceOf(DeckUnresolvedCardsError);

    const [deck] = await db.select().from(decks).where(eq(decks.id, id));
    expect(deck?.name).toBe("Stable");
    const rows = await db.select().from(deckCards).where(eq(deckCards.deckId, id));
    expect(rows).toEqual([expect.objectContaining({ cardSlug: "fireball", quantity: 4 })]);
  });

  it("assigns sequential priority per section and orders decks by section and priority", async () => {
    const { db } = await createTestDb();
    await db.insert(users).values(user);

    await createDeckService(user.id, { name: "Casual Deck 1" }, db);
    await createDeckService(user.id, { name: "Casual Deck 2" }, db);
    await createDeckService(user.id, { name: "Tournament Deck 1", section: "competitive" }, db);
    await createDeckService(user.id, { name: "Tournament Deck 2", section: "competitive" }, db);

    const { getUserDecksSummary } = await import("./deck");
    const summary = await getUserDecksSummary(user.id, db);

    // competitive decks should come first, then 4fun decks, each ordered by priority
    expect(summary.map((d) => ({ name: d.name, section: d.section, priority: d.priority }))).toEqual([
      { name: "Tournament Deck 1", section: "competitive", priority: 0 },
      { name: "Tournament Deck 2", section: "competitive", priority: 1 },
      { name: "Casual Deck 1", section: "4fun", priority: 0 },
      { name: "Casual Deck 2", section: "4fun", priority: 1 },
    ]);
  });

  describe("reorderDecksService", () => {
    it("successfully reorders decks and moves across sections", async () => {
      const { db } = await createTestDb();
      await db.insert(users).values(user);

      const d1 = await createDeckService(user.id, { name: "D1", section: "competitive" }, db);
      const d2 = await createDeckService(user.id, { name: "D2", section: "competitive" }, db);
      const d3 = await createDeckService(user.id, { name: "D3", section: "4fun" }, db);

      const { reorderDecksService, getUserDecksSummary } = await import("./deck");

      // Move d1 to 4fun and promote d3 to competitive
      await reorderDecksService(user.id, [
        { id: d3.id, section: "competitive", priority: 0 },
        { id: d2.id, section: "competitive", priority: 1 },
        { id: d1.id, section: "4fun", priority: 0 },
      ], db);

      const summary = await getUserDecksSummary(user.id, db);
      expect(summary.map((d) => ({ name: d.name, section: d.section, priority: d.priority }))).toEqual([
        { name: "D3", section: "competitive", priority: 0 },
        { name: "D2", section: "competitive", priority: 1 },
        { name: "D1", section: "4fun", priority: 0 },
      ]);
    });

    it("rejects duplicates or empty updates", async () => {
      const { db } = await createTestDb();
      const { reorderDecksService } = await import("./deck");

      await expect(reorderDecksService(user.id, [], db)).rejects.toBeInstanceOf(DeckValidationError);
      await expect(
        reorderDecksService(user.id, [
          { id: "d1", section: "competitive", priority: 0 },
          { id: "d1", section: "4fun", priority: 1 },
        ], db)
      ).rejects.toBeInstanceOf(DeckValidationError);
    });

    it("rejects updates if any deck belongs to another user and does not modify database", async () => {
      const { db } = await createTestDb();
      await db.insert(users).values([
        user,
        { id: "other-user", name: "Other", friendCode: "GA-OTH01" },
      ]);

      const myDeck = await createDeckService(user.id, { name: "My Deck", section: "competitive" }, db);
      const otherDeck = await createDeckService("other-user", { name: "Other Deck", section: "competitive" }, db);

      const { reorderDecksService, getUserDecksSummary } = await import("./deck");

      await expect(
        reorderDecksService(user.id, [
          { id: myDeck.id, section: "4fun", priority: 0 },
          { id: otherDeck.id, section: "4fun", priority: 1 },
        ], db)
      ).rejects.toBeInstanceOf(DeckNotFoundError);

      // Verify atomic rollback: myDeck was NOT changed to 4fun
      const summary = await getUserDecksSummary(user.id, db);
      expect(summary[0].section).toBe("competitive");
    });

    it("orders public decks by section and priority while omitting section property", async () => {
      const { db } = await createTestDb();
      await db.insert(users).values(user);

      const comp = await createDeckService(user.id, { name: "Tournament Deck", section: "competitive" }, db);
      const fun = await createDeckService(user.id, { name: "Kitchen Table", section: "4fun" }, db);
      await createDeckService(user.id, { name: "Secret Deck", section: "competitive" }, db);

      const { getPublicDecksByUserId } = await import("../db/repositories/deck-repository");
      await db.update(decks).set({ isPublic: true }).where(inArray(decks.id, [comp.id, fun.id]));

      const publicDecks = await getPublicDecksByUserId(user.id, db);

      expect(publicDecks).toHaveLength(2);
      expect(publicDecks[0].name).toBe("Tournament Deck");
      expect(publicDecks[1].name).toBe("Kitchen Table");
      expect((publicDecks[0] as any).section).toBeUndefined();
      expect((publicDecks[1] as any).section).toBeUndefined();
    });
  });

  describe("flip cards", () => {
    async function seedFlipCard() {
      const { db } = await createTestDb();
      await db.insert(users).values(user);
      await db.insert(cards).values({
        slug: "fabled-azurite-fatestone",
        name: "Fabled Azurite Fatestone",
        element: "WATER",
        class: "TAMER",
        type: "REGALIA",
      });
      await db.insert(cardEditions).values({
        id: "front-ed",
        cardSlug: "fabled-azurite-fatestone",
        setPrefix: "FTC",
        setName: "Fated Chronicles",
        collectorNumber: "001",
        rarity: 5,
        imageUrl: "https://img/front.jpg",
      });
      await db.insert(cardEditionFaces).values({
        id: "back-ed",
        editionId: "front-ed",
        cardSlug: "fabled-azurite-fatestone",
        name: "Seiryuu, Azure Dragon",
        imageUrl: "https://img/back.jpg",
      });
      return db;
    }

    it("resolves a list line naming the back face to the front card", async () => {
      const db = await seedFlipCard();

      const { id } = await createDeckService(user.id, {
        name: "Seiryuu",
        omnidexText: "# Material Deck\n1 Seiryuu, Azure Dragon",
      }, db);

      const rows = await db.select().from(deckCards).where(eq(deckCards.deckId, id));
      expect(rows).toEqual([expect.objectContaining({ cardSlug: "fabled-azurite-fatestone", zone: "material" })]);
      const placeholders = await db.select().from(cards).where(eq(cards.type, "UNKNOWN"));
      expect(placeholders).toEqual([]);
    });

    it("returns the back face with deck cards", async () => {
      const db = await seedFlipCard();
      const { id } = await createDeckService(user.id, {
        name: "Seiryuu",
        omnidexText: "# Material Deck\n1 Fabled Azurite Fatestone",
      }, db);

      const detail = await getDeckDetailService(id, db);

      expect(detail?.cards.material[0]).toMatchObject({
        imageUrl: "https://img/front.jpg",
        backFace: { name: "Seiryuu, Azure Dragon", imageUrl: "https://img/back.jpg" },
      });
    });
  });
});
