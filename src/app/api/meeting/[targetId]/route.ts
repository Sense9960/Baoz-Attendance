import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse, readOptionalJsonBody } from "@/lib/http";
import { cancelMeeting, requestMeeting } from "@/lib/meeting";
import { meetingRequestSchema } from "@/lib/presence-contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ targetId: string }> };

// POST /api/meeting/[targetId] — any signed-in user. Body { reason? } or empty. MyMeetingRequest;
// 400 bad body / requesting yourself, 404 unknown target / not on the board.
export async function POST(req: Request, { params }: Context) {
  try {
    const user = await requireRole();
    const { targetId } = await params;
    const body = meetingRequestSchema.parse(await readOptionalJsonBody(req));
    return NextResponse.json(await requestMeeting(user.id, targetId, body));
  } catch (err) {
    return errorResponse(err);
  }
}

// DELETE /api/meeting/[targetId] — any signed-in user. MeetingCancelResult; idempotent.
export async function DELETE(_req: Request, { params }: Context) {
  try {
    const user = await requireRole();
    const { targetId } = await params;
    return NextResponse.json(await cancelMeeting(user.id, targetId));
  } catch (err) {
    return errorResponse(err);
  }
}
