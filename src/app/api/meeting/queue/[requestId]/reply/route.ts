import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { errorResponse, readJsonBody } from "@/lib/http";
import { replyMeeting } from "@/lib/meeting";
import { meetingReplySchema } from "@/lib/presence-contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ requestId: string }> };

// POST /api/meeting/queue/[requestId]/reply — BOSS, ADMIN. Body: meetingReplySchema.
// MeetingQueue; 404 when the request is not in the caller's queue.
export async function POST(req: Request, { params }: Context) {
  try {
    const user = await requireRole(...STATUS_EDITOR_ROLES);
    const { requestId } = await params;
    const { reply } = meetingReplySchema.parse(await readJsonBody(req));
    return NextResponse.json(await replyMeeting(user.id, requestId, reply));
  } catch (err) {
    return errorResponse(err);
  }
}
