import type { NextAuthConfig } from "next-auth";
import { hasRole, isRole, STATUS_EDITOR_ROLES } from "@/lib/auth/roles";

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
    authorized({ auth, request: { nextUrl } }) {
      const user = auth?.user;

      if (isPath(nextUrl.pathname, "/login")) {
        return user ? Response.redirect(new URL("/", nextUrl)) : true;
      }
      if (!user) return false; // redirects to /login?callbackUrl=...

      if (isPath(nextUrl.pathname, "/me") && !hasRole(user, STATUS_EDITOR_ROLES)) {
        return Response.redirect(new URL("/", nextUrl));
      }
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.id === "string" && isRole(token.role)) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
