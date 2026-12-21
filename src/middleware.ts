import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/config";

// Blocks every page for signed-out users (redirect to /login).
// API routes are excluded: they check access themselves with requireRole().
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: [
    "/((?!api/|_next/|favicon.ico|sw.js|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|ico|webp)$).*)",
  ],
};
