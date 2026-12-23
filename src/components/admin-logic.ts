// Pure helpers for /admin (no React, no browser APIs).
import type { AdminUser, Role, AdminUserWithPassword } from "@/lib/account-contract";
import { ADMIN_TEXT } from "@/lib/ui-text";

// Only people who can set a status may be on the board (the server enforces this).
export function canBeOnBoard(role: Role): boolean {
  return role === "BOSS" || role === "ADMIN";
}

// Replace in place; a new account goes first so the admin sees it.
export function upsertUser(users: readonly AdminUser[], user: AdminUser): AdminUser[] {
  if (!users.some((u) => u.id === user.id)) return [user, ...users];
  return users.map((u) => (u.id === user.id ? user : u));
}

// The server's own (Vietnamese) message for expected errors, a generic one otherwise.
export function adminErrorMessage(status: number | undefined, message: string): string {
  return status !== undefined && [0, 400, 403, 404, 409].includes(status) ? message : ADMIN_TEXT.error;
}

// One entry per account: a newer password replaces the old one, others stay on screen.
export function upsertReveal(list: readonly AdminUserWithPassword[], next: AdminUserWithPassword): AdminUserWithPassword[] {
  return [next, ...list.filter((r) => r.user.id !== next.user.id)];
}
