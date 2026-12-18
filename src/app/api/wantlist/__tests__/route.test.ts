import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

let testDb: any;

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "u-wantlist" } }),
}));

vi.mock("@/db", () => ({
  db: new Proxy({}, {
    get: (_, prop) => {
      return testDb?.[prop];
    },
  }),
}));

import { createTestDb } from "@/db/test-utils";
import { cards, users } from "@/db/schema";
import { listPersonalWants } from "@/db/repositories/personal-wants-repository";
import { POST } from "../route";

function postRequest(body: unknown) {
  return new NextRequest("http://localhost/api/wantlist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/wantlist", () => {
  beforeEach(async () => {
    const { db } = await createTestDb();
    testDb = db;

    await testDb.insert(users).values({
      id: "u-wantlist",
      name: "Want Collector",
      email: "want@example.com",
      friendCode: "GA-WNT1",
    });
    await testDb.insert(cards).values({
      slug: "fracturize",
      name: "Fracturize",
      element: "NORM",
      class: "MAGE",
      type: "ACTION",
      subtypes: "[]",
      effect: null,
    });
  });

  it("adds a card-level want for the signed-in collector and increments on repeat", async () => {
    const first = await POST(postRequest({ cardSlug: "fracturize" }));
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      success: true,
      cardSlug: "fracturize",
      cardName: "Fracturize",
      desiredQuantity: 1,
    });

    const second = await POST(postRequest({ cardSlug: "fracturize", quantity: 2 }));
    expect((await second.json()).desiredQuantity).toBe(3);

    const wants = await listPersonalWants("u-wantlist", testDb);
    expect(wants).toHaveLength(1);
    expect(wants[0]).toMatchObject({ cardSlug: "fracturize", editionId: null, foil: null, desiredQuantity: 3 });
  });

  it("returns 404 for a card that is not in the catalog", async () => {
    const res = await POST(postRequest({ cardSlug: "not-a-card" }));
    expect(res.status).toBe(404);
    expect(await listPersonalWants("u-wantlist", testDb)).toHaveLength(0);
  });

  it("rejects an invalid body with 400", async () => {
    expect((await POST(postRequest({}))).status).toBe(400);
    expect((await POST(postRequest({ cardSlug: "fracturize", quantity: 0 }))).status).toBe(400);
    expect((await POST(postRequest({ cardSlug: "fracturize", quantity: 1.5 }))).status).toBe(400);
  });
});
