import { NextResponse } from "next/server";
import { createUserSchema } from "@/lib/account-contract";
import { requireRole } from "@/lib/auth";
import { errorResponse, readJsonBody } from "@/lib/http";
import { createUser, listUsers } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/admin/users — ADMIN. AdminUserList.
export async function GET() {
  try {
    await requireRole("ADMIN");
    return NextResponse.json(await listUsers());
  } catch (err) {
    return errorResponse(err);
  }
}

// POST /api/admin/users — ADMIN. Body: createUserSchema. AdminUserWithPassword, 409 email taken.
export async function POST(req: Request) {
  try {
    await requireRole("ADMIN");
    const body = createUserSchema.parse(await readJsonBody(req));
    return NextResponse.json(await createUser(body), { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
