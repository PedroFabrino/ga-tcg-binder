import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../route";

describe("GET /api/images/proxy", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects missing url parameter", async () => {
    const req = new NextRequest("http://localhost:3002/api/images/proxy");
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it("rejects non-https or disallowed hosts", async () => {
    const req1 = new NextRequest("http://localhost:3002/api/images/proxy?url=http://api.gatcg.com/a.jpg");
    expect((await GET(req1)).status).toBe(400);

    const req2 = new NextRequest("http://localhost:3002/api/images/proxy?url=https://evil.example.com/a.jpg");
    expect((await GET(req2)).status).toBe(400);
  });

  it("proxies valid allowlisted image URLs", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(bytes, {
        status: 200,
        headers: { "Content-Type": "image/png" },
      })
    );

    const req = new NextRequest(
      "http://localhost:3002/api/images/proxy?url=https://api.gatcg.com/cards/images/doa_001.jpg"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/png");
    const buf = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(buf)).toEqual([137, 80, 78, 71]);
  });
});
