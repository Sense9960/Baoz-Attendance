import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { addWatch, removeWatch } from "@/lib/watch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ targetId: string }> };

// POST /api/watch/[targetId] — any signed-in user. WatchResult; 400 self,
// 404 unknown / not on the board, 409 target already AVAILABLE.
export async function POST(_req: Request, { params }: Context) {
  try {
    const user = await requireRole();
    const { targetId } = await params;
    return NextResponse.json(await addWatch(user.id, targetId));
  } catch (err) {
    return errorResponse(err);
  }
}

// DELETE /api/watch/[targetId] — any signed-in user. WatchResult; idempotent.
export async function DELETE(_req: Request, { params }: Context) {
  try {
    const user = await requireRole();
    const { targetId } = await params;
    return NextResponse.json(await removeWatch(user.id, targetId));
  } catch (err) {
    return errorResponse(err);
  }
}
