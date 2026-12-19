import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { DEFAULT_USER_ID, ensureDefaultUserAndSeed } from "@/services/seed";
import { saveDeckCardListForUser } from "@/services/deck-card-list";
import { parseDeckCardListRequest } from "@/lib/deck-card-list-validator";
import { deckErrorResponse } from "../../deck-error-response";

/** Replaces the deck's whole card list (the deck editor's Save). */
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  const parsed = parseDeckCardListRequest(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    await ensureDefaultUserAndSeed();
    const session = await auth();
    // Fall back to DEFAULT_USER_ID in local/demo mode, as the other deck routes do.
    const userId = session?.user?.id || DEFAULT_USER_ID;
    const result = await saveDeckCardListForUser(userId, params.id, parsed.data);
    return NextResponse.json({ success: true, ...result });
  } catch (error: unknown) {
    return deckErrorResponse(error, "PUT /api/decks/[id]/cards");
  }
}
