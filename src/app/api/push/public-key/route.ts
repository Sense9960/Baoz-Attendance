import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import type { PushPublicKey } from "@/lib/presence-contract";
import { getVapidPublicKey } from "@/lib/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/push/public-key — any signed-in user. PushPublicKey (null = push disabled).
export async function GET() {
  try {
    await requireRole();
    const body: PushPublicKey = { publicKey: getVapidPublicKey() };
    return NextResponse.json(body);
  } catch (err) {
    return errorResponse(err);
  }
}
