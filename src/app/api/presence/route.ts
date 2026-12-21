import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { getPresenceList } from "@/lib/presence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/presence — any signed-in user. PresenceCard[] (hidden cards masked).
export async function GET() {
  try {
    const user = await requireRole();
    return NextResponse.json(await getPresenceList(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}
