import { NextResponse } from "next/server";
import { getFlipFaceIndex } from "@/services/card-faces";
import { ensureDefaultUserAndSeed } from "@/services/seed";

/** Every flip card's back face, for the site-wide card picture. Public catalog data. */
export async function GET() {
  try {
    await ensureDefaultUserAndSeed();
    const index = await getFlipFaceIndex();
    return NextResponse.json(index, {
      headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" },
    });
  } catch (error: unknown) {
    console.error("[GET /api/catalog/faces] Internal failure:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
