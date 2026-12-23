import { NextResponse } from "next/server";
import { changePasswordSchema } from "@/lib/account-contract";
import { getSessionUser } from "@/lib/auth";
import { errorResponse, HttpError, readJsonBody } from "@/lib/http";
import { changeOwnPassword } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/account/password — any signed-in user. Body: changePasswordSchema. { ok: true }.
// Uses getSessionUser(): requireRole() rejects users who still have to change their password.
export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, "Chưa đăng nhập");
    await changeOwnPassword(user.id, changePasswordSchema.parse(await readJsonBody(req)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
