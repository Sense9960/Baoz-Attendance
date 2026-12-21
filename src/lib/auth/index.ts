import type { Role } from "@prisma/client";
import NextAuth, { type Session } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/lib/auth/config";
import { verifyCredentials } from "@/lib/auth/credentials";
import { HttpError } from "@/lib/http";
import { hasRole, type SessionUser } from "@/lib/auth/roles";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      authorize: (credentials) => verifyCredentials(credentials),
    }),
  ],
});

function toSessionUser(session: Session | null): SessionUser | null {
  const u = session?.user;
  if (!u?.id || !u.role || !u.email) return null;
  return { id: u.id, name: u.name ?? "", email: u.email, role: u.role };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  return toSessionUser(await auth());
}

// For route handlers: throws HttpError(401) when signed out, HttpError(403) on wrong role.
// Call with no roles to only require a signed-in user.
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Chưa đăng nhập");
  if (!hasRole(user, roles)) throw new HttpError(403, "Không có quyền");
  return user;
}
