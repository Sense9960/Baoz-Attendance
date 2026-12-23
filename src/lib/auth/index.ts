import type { Role } from "@prisma/client";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/lib/auth/config";
import { authorizeLogin } from "@/lib/auth/login";
import { type AuthedUser, hasRole } from "@/lib/auth/roles";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      authorize: (credentials, request) => authorizeLogin(credentials, request),
    }),
  ],
});

// The signed-in user, re-read from the DB on every call. The JWT lives 30 days, so it only
// proves who signed in: a locked or deleted user, or a token from before the last password
// change (older sessionVersion), counts as signed out. The role is never taken from the token.
export async function getSessionUser(): Promise<AuthedUser | null> {
  const token = (await auth())?.user;
  if (!token?.id) return null;
  const user = await db.user.findUnique({
    where: { id: token.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      sessionVersion: true,
      mustChangePassword: true,
    },
  });
  if (!user?.active || user.sessionVersion !== token.sessionVersion) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}

// For route handlers: throws HttpError(401) when signed out, HttpError(403) on wrong role.
// Call with no roles to only require a signed-in user. A user still on an admin-issued
// password gets 403 everywhere until they change it (POST /api/account/password).
export async function requireRole(...roles: Role[]): Promise<AuthedUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Chưa đăng nhập");
  if (user.mustChangePassword) throw new HttpError(403, "Cần đổi mật khẩu trước");
  if (!hasRole(user, roles)) throw new HttpError(403, "Không có quyền");
  return user;
}
