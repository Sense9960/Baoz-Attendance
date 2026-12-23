// Accounts: the only code that creates or changes User rows (besides the seed and
// scripts/create-admin.mjs). Accounts are locked, never deleted.
// Privacy: never log emails, names or passwords.
import type { Prisma } from "@prisma/client";
import type {
  AdminUser,
  AdminUserList,
  AdminUserWithPassword,
  ChangePasswordInput,
  CreateUserData,
  Role,
  UpdateUserData,
} from "@/lib/account-contract";
import { generatePassword, hashPassword, verifyPassword } from "@/lib/auth/password";
import { STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { createThrottle } from "@/lib/auth/throttle";
import { publishBoardChange, publishSessionRevoked } from "@/lib/bus";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { clearMeetingsOf } from "@/lib/meeting";
import { clearWatchesOf } from "@/lib/watch";

const adminUserSelect = {
  id: true,
  name: true,
  title: true,
  email: true,
  role: true,
  showStatus: true,
  active: true,
  mustChangePassword: true,
} satisfies Prisma.UserSelect;

// Only people who can set a status may be on the board.
function canBeOnBoard(role: Role): boolean {
  return (STATUS_EDITOR_ROLES as readonly Role[]).includes(role);
}

function hasPrismaCode(err: unknown, code: string): boolean {
  return typeof err === "object" && err !== null && "code" in err && err.code === code;
}

export async function listUsers(): Promise<AdminUserList> {
  const users = await db.user.findMany({ select: adminUserSelect });
  // Active first, then by name (SQLite would sort "Đ" after "Z").
  users.sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "vi"));
  return { users };
}

// 409 when the email is taken. The generated password is returned once.
export async function createUser(input: CreateUserData): Promise<AdminUserWithPassword> {
  const password = generatePassword();
  const passwordHash = await hashPassword(password);
  let user: AdminUser;
  try {
    user = await db.user.create({
      data: {
        name: input.name,
        title: input.title ?? null,
        email: input.email,
        role: input.role,
        showStatus: canBeOnBoard(input.role) && (input.showStatus ?? false),
        passwordHash,
        mustChangePassword: true,
      },
      select: adminUserSelect,
    });
  } catch (err) {
    if (hasPrismaCode(err, "P2002")) throw new HttpError(409, "Email này đã có tài khoản");
    throw err;
  }
  if (user.showStatus) publishBoardChange();
  return { user, password };
}

// 404 unknown user, 400 when admins would lock or demote themselves (so one always remains).
export async function updateUser(actorId: string, userId: string, input: UpdateUserData): Promise<AdminUser> {
  if (actorId === userId && (input.active === false || (input.role !== undefined && input.role !== "ADMIN"))) {
    throw new HttpError(400, "Không thể tự khoá hoặc tự bỏ quyền quản trị của mình");
  }
  const before = await db.user.findUnique({ where: { id: userId }, select: adminUserSelect });
  if (!before) throw new HttpError(404, "Không tìm thấy người dùng");

  const role = input.role ?? before.role;
  const active = input.active ?? before.active;
  const user = await db.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      title: input.title,
      role,
      active,
      showStatus: active && canBeOnBoard(role) && (input.showStatus ?? before.showStatus),
      ...(active ? {} : { sessionVersion: { increment: 1 } }),
    },
    select: adminUserSelect,
  });

  // Clean up by the resulting state, not by the diff: if this fails, saving again finishes it.
  if (!active) {
    publishSessionRevoked({ userId });
    await db.pushSubscription.deleteMany({ where: { userId } });
  }
  await clearWatchesOf(userId, { asWatcher: !active, asTarget: !user.showStatus });
  await clearMeetingsOf(userId, { asRequester: !active, asTarget: !user.showStatus });

  const cardChanged = before.name !== user.name || before.title !== user.title;
  if (before.showStatus !== user.showStatus || (user.showStatus && cardChanged)) publishBoardChange();
  return user;
}

// New random password, returned once; signs the user out everywhere. 404 unknown user.
export async function resetPassword(userId: string): Promise<AdminUserWithPassword> {
  const password = generatePassword();
  const passwordHash = await hashPassword(password);
  let user: AdminUser;
  try {
    user = await db.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: true, sessionVersion: { increment: 1 } },
      select: adminUserSelect,
    });
  } catch (err) {
    if (hasPrismaCode(err, "P2025")) throw new HttpError(404, "Không tìm thấy người dùng");
    throw err;
  }
  publishSessionRevoked({ userId });
  return { user, password };
}

// Someone at an unlocked phone must not be able to guess the current password.
const changeThrottle = createThrottle({ limit: 5, windowMs: 15 * 60_000 });

// 400 wrong current password (not 401: the session itself is fine) or unchanged password,
// 429 after too many wrong tries. Signs the user out everywhere, this device included.
export async function changeOwnPassword(userId: string, input: ChangePasswordInput): Promise<void> {
  if (!changeThrottle.take(userId)) throw new HttpError(429, "Thử sai quá nhiều lần. Đợi 15 phút rồi thử lại.");
  const user = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new HttpError(400, "Mật khẩu hiện tại không đúng");
  }
  changeThrottle.clear(userId);
  if (input.newPassword === input.currentPassword) throw new HttpError(400, "Mật khẩu mới phải khác mật khẩu cũ");

  await db.user.update({
    where: { id: userId },
    data: {
      passwordHash: await hashPassword(input.newPassword),
      mustChangePassword: false,
      sessionVersion: { increment: 1 },
    },
  });
  publishSessionRevoked({ userId });
}
