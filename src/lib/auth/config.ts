import type { NextAuthConfig } from "next-auth";
import { isRole } from "@/lib/auth/roles";

const THIRTY_DAYS = 60 * 60 * 24 * 30;

function isPath(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

// Edge-safe part of the Auth.js config (no Prisma, no bcrypt) — used by middleware.
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: THIRTY_DAYS },
  providers: [],
  callbacks: {
    // Edge check: only "is there a signed token". Revoked sessions, locked users and roles
    // are checked against the DB by getSessionUser() in pages and API routes. /login must
    // stay open here, or a revoked token would bounce between / and /login forever.
    authorized({ auth, request: { nextUrl } }) {
      if (isPath(nextUrl.pathname, "/login")) return true;
      return Boolean(auth?.user); // false redirects to /login?callbackUrl=...
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.sv = user.sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.id === "string" && isRole(token.role)) {
        session.user.id = token.id;
        session.user.role = token.role;
        // Tokens issued before session versions existed count as version 0.
        session.user.sessionVersion = typeof token.sv === "number" ? token.sv : 0;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
