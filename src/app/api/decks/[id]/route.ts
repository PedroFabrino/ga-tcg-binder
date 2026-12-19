import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { DEFAULT_USER_ID, ensureDefaultUserAndSeed } from "@/services/seed";
import {
  getDeckDetailService,
  updateDeckForUser,
  deleteDeckForUser,
} from "@/services/deck";
import { parseDeckUpdateRequest } from "@/lib/deck-update-validator";
import { deckErrorResponse } from "../deck-error-response";

async function currentUserId(): Promise<string> {
  await ensureDefaultUserAndSeed();
  const session = await auth();
  // Fall back to DEFAULT_USER_ID in local/demo mode, as the other deck routes do.
  return session?.user?.id || DEFAULT_USER_ID;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureDefaultUserAndSeed();
    const detail = await getDeckDetailService(params.id);

    if (!detail) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    return NextResponse.json(detail);
  } catch (error: unknown) {
    return deckErrorResponse(error, "GET /api/decks/[id]");
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  const parsed = parseDeckUpdateRequest(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const userId = await currentUserId();
    const { warnings } = await updateDeckForUser(userId, params.id, parsed.data);
    return NextResponse.json({ success: true, warnings });
  } catch (error: unknown) {
    return deckErrorResponse(error, "PUT /api/decks/[id]");
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const userId = await currentUserId();
    await deleteDeckForUser(userId, params.id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return deckErrorResponse(error, "DELETE /api/decks/[id]");
  }
}
