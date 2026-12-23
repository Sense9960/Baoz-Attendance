// Shared contract for accounts: /api/admin/users* (ADMIN) and /api/account/password.
// Client-safe: no Prisma runtime, no server imports.
import type { Role } from "@prisma/client";
import { z } from "zod";

export type { Role };

export const ROLE_VALUES = ["BOSS", "STAFF", "ADMIN", "SECRETARY"] as const satisfies readonly Role[];

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72; // bcrypt ignores everything after 72 bytes

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH)
  .refine((v) => new TextEncoder().encode(v).length <= PASSWORD_MAX_BYTES, { message: "Mật khẩu quá dài" });

const name = z.string().trim().min(1).max(100);
const title = z
  .string()
  .trim()
  .max(100)
  .transform((v) => (v === "" ? null : v))
  .nullable();

// POST /api/admin/users. The server generates the password. `showStatus` (on the board)
// only applies to roles that can set a status; it is forced to false for the others.
export const createUserSchema = z.object({
  name,
  title: title.optional(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  role: z.enum(ROLE_VALUES),
  showStatus: z.boolean().optional(),
});
export type CreateUserInput = z.input<typeof createUserSchema>;
export type CreateUserData = z.output<typeof createUserSchema>;

// PATCH /api/admin/users/[id]. Omitted fields are unchanged. `active: false` locks the
// account: signed out everywhere, off the board, watches/requests/push removed.
export const updateUserSchema = z
  .object({
    name: name.optional(),
    title: title.optional(),
    role: z.enum(ROLE_VALUES).optional(),
    showStatus: z.boolean().optional(),
    active: z.boolean().optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Không có gì để đổi" });
export type UpdateUserInput = z.input<typeof updateUserSchema>;
export type UpdateUserData = z.output<typeof updateUserSchema>;

export type AdminUser = {
  id: string;
  name: string;
  title: string | null;
  email: string;
  role: Role;
  showStatus: boolean;
  active: boolean;
  mustChangePassword: boolean;
};
export type AdminUserList = { users: AdminUser[] };

// POST /api/admin/users and POST /api/admin/users/[id]/reset-password. The password is
// returned this one time only; the user must change it at the next sign-in.
export type AdminUserWithPassword = { user: AdminUser; password: string };

// POST /api/account/password → { ok: true }. Signs the user out everywhere, this device included.
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: newPasswordSchema,
});
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
