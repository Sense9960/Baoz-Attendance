import type { Role } from "@prisma/client";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

// What getSessionUser() / requireRole() return: always fresh from the DB.
export type AuthedUser = SessionUser & { mustChangePassword: boolean };

const ROLES = ["BOSS", "STAFF", "ADMIN", "SECRETARY"] as const satisfies readonly Role[];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

// Roles allowed to change their own presence status. STAFF is never allowed.
export const STATUS_EDITOR_ROLES = ["BOSS", "ADMIN"] as const satisfies readonly Role[];

// An empty `roles` list means "any signed-in user".
export function hasRole(
  user: { role?: Role | null } | null | undefined,
  roles: readonly Role[],
): boolean {
  if (!user?.role) return false;
  return roles.length === 0 || roles.includes(user.role);
}
