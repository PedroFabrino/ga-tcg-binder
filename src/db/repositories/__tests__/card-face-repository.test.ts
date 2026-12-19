import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "@/db/test-utils";
import { cardEditionFaces, cardEditions, cards, deckCards, decks, users } from "@/db/schema";
import { getFlipFaceIndex } from "@/services/card-faces";
import {
  findCardByFaceName,
  queryFacesByEditionIds,
  remapPlaceholderDeckCardsToFaces,
} from "../card-face-repository";

async function seedFlipCard() {
  const { db } = await createTestDb();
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

describe("card face repository", () => {
  it("builds the site-wide flip index keyed by printing, front picture and slug", async () => {
    const db = await seedFlipCard();
    const back = { name: "Seiryuu, Azure Dragon", imageUrl: "https://img/back.jpg" };
    expect(await getFlipFaceIndex(db)).toEqual({
      byEdition: { "front-ed": back },
      byFrontImage: { "https://img/front.jpg": back },
      bySlug: { "fabled-azurite-fatestone": back },
    });
  });

  it("finds faces by printing", async () => {
    const db = await seedFlipCard();
    expect(await queryFacesByEditionIds(["front-ed"], db)).toEqual([
      expect.objectContaining({ id: "back-ed", name: "Seiryuu, Azure Dragon" }),
    ]);
    expect(await queryFacesByEditionIds([], db)).toEqual([]);
  });

  it("resolves a back-face name to the front card, ignoring case", async () => {
    const db = await seedFlipCard();
    const card = await findCardByFaceName("seiryuu, azure dragon", db);
    expect(card?.slug).toBe("fabled-azurite-fatestone");
    expect(await findCardByFaceName("Not A Face", db)).toBeUndefined();
  });

  it("moves deck rows off a placeholder card named after a face", async () => {
    const db = await seedFlipCard();
    await db.insert(users).values({ id: "u1", friendCode: "GA-FACE01" });
    await db.insert(decks).values({ id: "d1", userId: "u1", name: "Seiryuu" });
    await db.insert(cards).values({
      slug: "seiryuu-azure-dragon",
      name: "Seiryuu, Azure Dragon",
      element: "NORM",
      class: "ALL",
      type: "UNKNOWN",
    });
    await db.insert(deckCards).values({
      id: "dc1",
      deckId: "d1",
      cardSlug: "seiryuu-azure-dragon",
      zone: "material",
      quantity: 1,
    });

    expect(await remapPlaceholderDeckCardsToFaces(db)).toBe(1);
    const [row] = await db.select().from(deckCards).where(eq(deckCards.id, "dc1"));
    expect(row.cardSlug).toBe("fabled-azurite-fatestone");
    expect(await remapPlaceholderDeckCardsToFaces(db)).toBe(0);
  });

  it("merges a placeholder row into the deck's existing front-card row", async () => {
    const db = await seedFlipCard();
    await db.insert(users).values({ id: "u1", friendCode: "GA-FACE02" });
    await db.insert(decks).values({ id: "d1", userId: "u1", name: "Both" });
    await db.insert(cards).values({
      slug: "seiryuu-azure-dragon",
      name: "Seiryuu, Azure Dragon",
      element: "NORM",
      class: "ALL",
      type: "UNKNOWN",
    });
    await db.insert(deckCards).values([
      { id: "front", deckId: "d1", cardSlug: "fabled-azurite-fatestone", zone: "material", quantity: 1 },
      { id: "placeholder", deckId: "d1", cardSlug: "seiryuu-azure-dragon", zone: "material", quantity: 1 },
    ]);

    expect(await remapPlaceholderDeckCardsToFaces(db)).toBe(1);
    const rows = await db.select().from(deckCards);
    expect(rows).toEqual([expect.objectContaining({ id: "front", cardSlug: "fabled-azurite-fatestone", quantity: 2 })]);
  });
});
