import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { suggestCards } from "@/services/card-suggest";

/** Card autocomplete for the deck editor: `?q=fire&limit=10`. */
export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const query = (url.searchParams.get("q") || "").slice(0, 100);
    const limit = Number.parseInt(url.searchParams.get("limit") || "10", 10);
    const session = await auth();
    const cards = await suggestCards(query, session?.user?.id ?? null, Number.isNaN(limit) ? 10 : limit);
    return NextResponse.json({ cards });
  } catch (error: unknown) {
    console.error("[GET /api/catalog/suggest] Internal failure:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
