import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { errorResponse } from "@/lib/http";
import { getMeetingQueue } from "@/lib/meeting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/meeting/queue — BOSS, ADMIN. MeetingQueue of the caller (oldest first).
export async function GET() {
  try {
    const user = await requireRole(...STATUS_EDITOR_ROLES);
    return NextResponse.json(await getMeetingQueue(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}
