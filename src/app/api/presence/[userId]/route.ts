import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse, readJsonBody } from "@/lib/http";
import { getPresenceCard, setPresenceFor } from "@/lib/presence";
import { presenceUpdateSchema } from "@/lib/presence-contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ userId: string }> };

// PUT /api/presence/[userId] — ADMIN (anyone), SECRETARY (a BOSS on the board, never `hidden`).
// Body: presenceUpdateSchema. Returns the target's PresenceCard as the caller sees it
// (masked if hidden); 404 if unknown.
export async function PUT(req: Request, { params }: Context) {
  try {
    const editor = await requireRole("ADMIN", "SECRETARY");
    const { userId } = await params;
    const body = presenceUpdateSchema.parse(await readJsonBody(req));
    const now = new Date();
    await setPresenceFor(editor.role, userId, body, now);
    return NextResponse.json(await getPresenceCard(userId, editor.id, now));
  } catch (err) {
    return errorResponse(err);
  }
}
