import { NextResponse } from "next/server";
import { updateUserSchema } from "@/lib/account-contract";
import { requireRole } from "@/lib/auth";
import { errorResponse, readJsonBody } from "@/lib/http";
import { updateUser } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

// PATCH /api/admin/users/[id] — ADMIN. Body: updateUserSchema. AdminUser; 404 unknown,
// 400 when locking or demoting yourself.
export async function PATCH(req: Request, { params }: Context) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = updateUserSchema.parse(await readJsonBody(req));
    return NextResponse.json(await updateUser(admin.id, id, body));
  } catch (err) {
    return errorResponse(err);
  }
}
