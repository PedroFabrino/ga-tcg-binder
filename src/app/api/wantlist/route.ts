import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { DEFAULT_USER_ID, ensureDefaultUserAndSeed } from "@/services/seed";
import { addCatalogWant } from "@/services/wantlist-service";
import { parseAddWantBody } from "@/lib/validation/wantlist-schemas";

export async function POST(req: NextRequest) {
  try {
    await ensureDefaultUserAndSeed();
    const session = await auth();
    const userId = session?.user?.id || DEFAULT_USER_ID;

    const raw = await req.json().catch(() => null);
    const parsed = parseAddWantBody(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const result = await addCatalogWant(userId, parsed.data.cardSlug, parsed.data.quantity);
    if (!result.success) {
      return NextResponse.json({ error: "Card not found in catalog" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
