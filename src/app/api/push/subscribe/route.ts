import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse, readJsonBody } from "@/lib/http";
import { pushSubscriptionSchema, pushUnsubscribeSchema } from "@/lib/presence-contract";
import { deleteSubscription, saveSubscription } from "@/lib/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/push/subscribe — any signed-in user. Body: PushSubscription.toJSON().
// Upsert by endpoint. Returns { ok: true }.
export async function POST(req: Request) {
  try {
    const user = await requireRole();
    const body = pushSubscriptionSchema.parse(await readJsonBody(req));
    await saveSubscription(user.id, body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}

// DELETE /api/push/subscribe — any signed-in user. Body: { endpoint }. Deletes only
// the caller's own subscription; idempotent. Returns { ok: true }.
export async function DELETE(req: Request) {
  try {
    const user = await requireRole();
    const { endpoint } = pushUnsubscribeSchema.parse(await readJsonBody(req));
    await deleteSubscription(user.id, endpoint);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
