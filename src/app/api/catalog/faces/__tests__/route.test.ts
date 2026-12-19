import { describe, expect, it, vi } from "vitest";

vi.mock("@/services/seed", () => ({ ensureDefaultUserAndSeed: vi.fn(async () => undefined) }));
vi.mock("@/services/card-faces", () => ({
  getFlipFaceIndex: vi.fn(async () => ({
    byEdition: { e1: { name: "Seiryuu, Azure Dragon", imageUrl: "https://img/back.jpg" } },
    byFrontImage: {},
    bySlug: {},
  })),
}));

import { GET, dynamic } from "../route";

describe("GET /api/catalog/faces", () => {
  it("is rendered per request, not frozen at build time", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("returns the flip index with a short public cache", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect((await res.json()).byEdition.e1.name).toBe("Seiryuu, Azure Dragon");
    expect(res.headers.get("Cache-Control")).toContain("max-age=300");
  });
});
