import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { resetPassword } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

// POST /api/admin/users/[id]/reset-password — ADMIN. AdminUserWithPassword; 404 unknown.
export async function POST(_req: Request, { params }: Context) {
  try {
    await requireRole("ADMIN");
    const { id } = await params;
    return NextResponse.json(await resetPassword(id), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
