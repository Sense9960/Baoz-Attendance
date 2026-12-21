import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { createPresenceStream, SSE_HEADERS } from "@/lib/presence-stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/presence/stream — any signed-in user. SSE: `snapshot` on open, then `update`
// per change (masked for this viewer), `ping` every 25 s. 401 JSON when signed out.
export async function GET(req: Request) {
  try {
    const user = await requireRole();
    return new Response(createPresenceStream({ viewerId: user.id, signal: req.signal }), {
      headers: SSE_HEADERS,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
