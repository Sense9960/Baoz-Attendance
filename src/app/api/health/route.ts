import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEXT_HEADERS = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };

// GET /api/health — no auth (Docker healthcheck). `ok` when the database answers, else 503.
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return new Response("ok", { headers: TEXT_HEADERS });
  } catch (err) {
    console.error("Health check failed", err instanceof Error ? err.message : err);
    return new Response("error", { status: 503, headers: TEXT_HEADERS });
  }
}
