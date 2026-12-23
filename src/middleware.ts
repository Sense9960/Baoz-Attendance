import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authConfig } from "@/lib/auth/config";
import { mayRenewSession } from "@/lib/auth/renewal";

const { auth } = NextAuth(authConfig);
// auth() is overloaded; this is the form that takes a middleware request.
const authMiddleware = auth as unknown as (request: NextRequest) => Promise<Response>;

// Blocks every page for signed-out users (redirect to /login).
// API routes are excluded: they check access themselves with requireRole().
export async function middleware(request: NextRequest): Promise<Response> {
  const response = await authMiddleware(request);
  if (!mayRenewSession(request)) response.headers.delete("set-cookie");
  return response;
}

export const config = {
  matcher: [
    "/((?!api/|_next/|favicon.ico|sw.js|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|ico|webp)$).*)",
  ],
};
