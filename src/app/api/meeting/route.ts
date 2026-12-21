import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { listMyMeetings } from "@/lib/meeting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/meeting — any signed-in user. MyMeetingRequests (the caller's own "Xin gặp").
export async function GET() {
  try {
    const user = await requireRole();
    return NextResponse.json(await listMyMeetings(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}
