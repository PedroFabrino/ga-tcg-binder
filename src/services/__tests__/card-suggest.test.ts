import { describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-utils";
import { cardEditionFaces, cardEditions, cards, collectionItems, users } from "@/db/schema";
import { suggestCards } from "../card-suggest";

async function seed() {
  const { db } = await createTestDb();
  await db.insert(users).values({ id: "u1", friendCode: "GA-SUGG01" });
  await db.insert(cards).values([
    { slug: "fire-blast", name: "Fire Blast", element: "FIRE", class: "MAGE", type: "ACTION", costReserve: 2 },
    { slug: "spirit-of-fire", name: "Spirit of Fire", element: "FIRE", class: "SPIRIT", type: "CHAMPION", level: 0 },
    { slug: "firebal", name: "Firebal", element: "NORM", class: "ALL", type: "UNKNOWN" },
    { slug: "fabled-azurite-fatestone", name: "Fabled Azurite Fatestone", element: "WATER", class: "TAMER", type: "REGALIA" },
  ]);
  await db.insert(cardEditions).values([
    { id: "fb-1", cardSlug: "fire-blast", setPrefix: "DOA", setName: "DOA", collectorNumber: "1", rarity: 1, imageUrl: "https://img/fb.jpg" },
    { id: "fate-1", cardSlug: "fabled-azurite-fatestone", setPrefix: "FTC", setName: "FTC", collectorNumber: "2", rarity: 5, imageUrl: "https://img/fate.jpg" },
  ]);
  await db.insert(cardEditionFaces).values({
    id: "fate-back",
    editionId: "fate-1",
    cardSlug: "fabled-azurite-fatestone",
    name: "Seiryuu, Azure Dragon",
    imageUrl: "https://img/seiryuu.jpg",
  });
  await db.insert(collectionItems).values([
    { id: "c1", userId: "u1", editionId: "fb-1", quantity: 2 },
    { id: "c2", userId: "u1", editionId: "fb-1", quantity: 1, foil: true },
  ]);
  return db;
}

describe("suggestCards", () => {
  it("ranks prefix matches first, skips placeholder cards, and counts owned copies", async () => {
    const db = await seed();
    const results = await suggestCards("fire", "u1", 10, db);
    expect(results.map((r) => r.slug)).toEqual(["fire-blast", "spirit-of-fire"]);
    expect(results[0]).toMatchObject({ imageUrl: "https://img/fb.jpg", owned: 3, costReserve: 2, backFace: null });
    expect(results[1]).toMatchObject({ imageUrl: null, owned: 0, level: 0 });
  });

  it("finds a flip card by its back-face name", async () => {
    const db = await seed();
    const [result] = await suggestCards("seiryuu", null, 10, db);
    expect(result).toMatchObject({
      slug: "fabled-azurite-fatestone",
      backFace: { name: "Seiryuu, Azure Dragon", imageUrl: "https://img/seiryuu.jpg" },
      owned: 0,
    });
  });

  it("needs at least 2 characters and caps the limit", async () => {
    const db = await seed();
    expect(await suggestCards("f", "u1", 10, db)).toEqual([]);
    expect(await suggestCards("fire", "u1", 1, db)).toHaveLength(1);
  });
});
