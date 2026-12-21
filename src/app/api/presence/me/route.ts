import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { errorResponse, readJsonBody } from "@/lib/http";
import { getMyPresence, setPresence } from "@/lib/presence";
import { presenceUpdateSchema } from "@/lib/presence-contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/presence/me — BOSS, ADMIN. MyPresence (own status, unfiltered + watcherCount).
export async function GET() {
  try {
    const user = await requireRole(...STATUS_EDITOR_ROLES);
    return NextResponse.json(await getMyPresence(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}

// PUT /api/presence/me — BOSS, ADMIN. Body: presenceUpdateSchema. Returns MyPresence.
export async function PUT(req: Request) {
  try {
    const user = await requireRole(...STATUS_EDITOR_ROLES);
    const body = presenceUpdateSchema.parse(await readJsonBody(req));
    const now = new Date();
    await setPresence(user.id, body, now);
    return NextResponse.json(await getMyPresence(user.id, now));
  } catch (err) {
    return errorResponse(err);
  }
}
