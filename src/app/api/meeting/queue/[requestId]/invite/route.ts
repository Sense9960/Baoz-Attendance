import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { errorResponse } from "@/lib/http";
import { inviteMeeting } from "@/lib/meeting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ requestId: string }> };

// POST /api/meeting/queue/[requestId]/invite — BOSS, ADMIN. "Mời vào": Web Push to the
// requester, request removed. New MeetingQueue; 404 when not in the caller's queue.
export async function POST(_req: Request, { params }: Context) {
  try {
    const user = await requireRole(...STATUS_EDITOR_ROLES);
    const { requestId } = await params;
    return NextResponse.json(await inviteMeeting(user.id, requestId));
  } catch (err) {
    return errorResponse(err);
  }
}
