import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { errorResponse } from "@/lib/http";
import { dismissMeeting } from "@/lib/meeting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ requestId: string }> };

// DELETE /api/meeting/queue/[requestId] — BOSS, ADMIN. "Bỏ qua" (no push).
// New MeetingQueue; 404 when the request is not in the caller's queue.
export async function DELETE(_req: Request, { params }: Context) {
  try {
    const user = await requireRole(...STATUS_EDITOR_ROLES);
    const { requestId } = await params;
    return NextResponse.json(await dismissMeeting(user.id, requestId));
  } catch (err) {
    return errorResponse(err);
  }
}
