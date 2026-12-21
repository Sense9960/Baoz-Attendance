import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { listWatches } from "@/lib/watch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/watch — any signed-in user. WatchList of the caller's "Báo khi rảnh".
export async function GET() {
  try {
    const user = await requireRole();
    return NextResponse.json(await listWatches(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}
