import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "@/db/test-utils";
import { cardEditionFaces, cardEditions } from "@/db/schema";
import { ingestApiCard, mapEditionFaces, type GatcgApiCard } from "../catalog-card-ingest";

/** Trimmed from the real api.gatcg.com payload for Fabled Azurite Fatestone. */
const FATESTONE: GatcgApiCard = {
  slug: "fabled-azurite-fatestone",
  name: "Fabled Azurite Fatestone",
  element: "WATER",
  classes: ["TAMER"],
  types: ["REGALIA", "ITEM"],
  editions: [
    {
      uuid: "o1yp6dnpyk",
      collector_number: "001",
      rarity: 5,
      image: "/cards/images/o1yp6dnpyk.jpg",
      set: { prefix: "FTC", name: "Fated Chronicles" },
      other_orientations: [
        {
          name: "Seiryuu, Azure Dragon",
          slug: "seiryuu-azure-dragon",
          effect: "Spellshroud",
          edition: { uuid: "tf5f2n38g0", image: "/cards/images/tf5f2n38g0.jpg", orientation: "back" },
        },
      ],
    },
  ],
};

describe("mapEditionFaces", () => {
  it("maps the back face with an absolute image URL", () => {
    expect(mapEditionFaces(FATESTONE.slug, FATESTONE.editions![0])).toEqual([
      {
        id: "tf5f2n38g0",
        editionId: "o1yp6dnpyk",
        cardSlug: "fabled-azurite-fatestone",
        orientation: "back",
        name: "Seiryuu, Azure Dragon",
        faceSlug: "seiryuu-azure-dragon",
        effect: "Spellshroud",
        imageUrl: "https://api.gatcg.com/cards/images/tf5f2n38g0.jpg",
      },
    ]);
  });

  it("skips faces without an edition id or image, and editions without faces", () => {
    expect(
      mapEditionFaces("x", {
        uuid: "e1",
        other_orientations: [{ name: "No Edition" }, { name: "No Image", edition: { uuid: "f1" } }],
      })
    ).toEqual([]);
    expect(mapEditionFaces("x", { uuid: "e2", other_orientations: null })).toEqual([]);
  });
});

describe("ingestApiCard", () => {
  it("stores the card, its printing and its back face", async () => {
    const { db } = await createTestDb();

    const counts = await ingestApiCard(FATESTONE, db);

    expect(counts).toEqual({ editions: 1, circulations: 0, faces: 1, firstEditionId: "o1yp6dnpyk" });
    const [edition] = await db.select().from(cardEditions).where(eq(cardEditions.id, "o1yp6dnpyk"));
    expect(edition.imageUrl).toBe("https://api.gatcg.com/cards/images/o1yp6dnpyk.jpg");
    const faces = await db.select().from(cardEditionFaces);
    expect(faces).toEqual([expect.objectContaining({ editionId: "o1yp6dnpyk", name: "Seiryuu, Azure Dragon" })]);
  });

  it("updates a face in place when the card is synced again", async () => {
    const { db } = await createTestDb();
    await ingestApiCard(FATESTONE, db);

    const renamed = structuredClone(FATESTONE);
    renamed.editions![0].other_orientations![0].name = "Seiryuu, Azure Dragon (errata)";
    await ingestApiCard(renamed, db);

    const faces = await db.select().from(cardEditionFaces);
    expect(faces).toHaveLength(1);
    expect(faces[0].name).toBe("Seiryuu, Azure Dragon (errata)");
  });
});
