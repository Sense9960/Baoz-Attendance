import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createUserSchema, updateUserSchema } from "@/lib/account-contract";

const m = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  deletePush: vi.fn(),
  clearMeetingsOf: vi.fn(),
  clearWatchesOf: vi.fn(),
  publishBoardChange: vi.fn(),
  publishSessionRevoked: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: m.findUnique, create: m.create, update: m.update },
    pushSubscription: { deleteMany: m.deletePush },
  },
}));
vi.mock("@/lib/bus", () => ({
  publishBoardChange: m.publishBoardChange,
  publishSessionRevoked: m.publishSessionRevoked,
}));
vi.mock("@/lib/meeting", () => ({ clearMeetingsOf: m.clearMeetingsOf }));
vi.mock("@/lib/watch", () => ({ clearWatchesOf: m.clearWatchesOf }));

import { changeOwnPassword, createUser, resetPassword, updateUser } from "./users";

const boss = {
  id: "boss",
  name: "Anh Minh",
  title: "Giám đốc",
  email: "boss@congty.vn",
  role: "BOSS",
  showStatus: true,
  active: true,
  mustChangePassword: false,
};

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.create.mockImplementation(async ({ data }) => ({ id: "new", active: true, ...data }));
  m.update.mockImplementation(async ({ data }) => ({
    ...boss,
    ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)),
  }));
});

describe("createUser", () => {
  const input = createUserSchema.parse({ name: " Lan ", email: " Lan@CongTy.vn ", role: "STAFF", showStatus: true });

  it("stores only a hash of the returned one-time password and forces a change", async () => {
    const { password } = await createUser(input);
    const { data } = m.create.mock.calls[0]![0];
    expect(data).toMatchObject({ name: "Lan", email: "lan@congty.vn", mustChangePassword: true });
    expect(JSON.stringify(data)).not.toContain(password);
    expect(await verifyPassword(password, data.passwordHash)).toBe(true);
  });

  it("never puts STAFF or SECRETARY on the board", async () => {
    expect((await createUser(input)).user.showStatus).toBe(false);
    expect((await createUser({ ...input, role: "SECRETARY" })).user.showStatus).toBe(false);
    expect(m.publishBoardChange).not.toHaveBeenCalled();
    expect((await createUser({ ...input, role: "BOSS" })).user.showStatus).toBe(true);
    expect(m.publishBoardChange).toHaveBeenCalledTimes(1);
  });

  it("returns 409 for a taken email", async () => {
    m.create.mockRejectedValue(Object.assign(new Error("unique"), { code: "P2002" }));
    await expect(createUser(input)).rejects.toMatchObject({ status: 409 });
  });
});

describe("updateUser", () => {
  it("stops admins from locking or demoting themselves, but lets them rename", async () => {
    await expect(updateUser("a", "a", { active: false })).rejects.toMatchObject({ status: 400 });
    await expect(updateUser("a", "a", { role: "STAFF" })).rejects.toMatchObject({ status: 400 });
    m.findUnique.mockResolvedValue({ ...boss, id: "a", role: "ADMIN" });
    await expect(updateUser("a", "a", { name: "Mới" })).resolves.toMatchObject({ name: "Mới" });
  });

  it("returns 404 for an unknown user", async () => {
    m.findUnique.mockResolvedValue(null);
    await expect(updateUser("a", "ghost", { name: "x" })).rejects.toMatchObject({ status: 404 });
  });

  it("locking signs out everywhere, leaves the board and cleans up", async () => {
    m.findUnique.mockResolvedValue(boss);
    await updateUser("a", "boss", { active: false });
    expect(m.update.mock.calls[0]![0].data).toMatchObject({
      active: false,
      showStatus: false,
      sessionVersion: { increment: 1 },
    });
    expect(m.publishSessionRevoked).toHaveBeenCalledWith({ userId: "boss" });
    expect(m.deletePush).toHaveBeenCalledWith({ where: { userId: "boss" } });
    expect(m.clearWatchesOf).toHaveBeenCalledWith("boss", { asWatcher: true, asTarget: true });
    expect(m.clearMeetingsOf).toHaveBeenCalledWith("boss", { asRequester: true, asTarget: true });
    expect(m.publishBoardChange).toHaveBeenCalledTimes(1);
  });

  it("a demoted boss leaves the board but stays signed in", async () => {
    m.findUnique.mockResolvedValue(boss);
    expect((await updateUser("a", "boss", { role: "STAFF" })).showStatus).toBe(false);
    expect(m.update.mock.calls[0]![0].data).not.toHaveProperty("sessionVersion");
    expect(m.publishSessionRevoked).not.toHaveBeenCalled();
    expect(m.clearMeetingsOf).toHaveBeenCalledWith("boss", { asRequester: false, asTarget: true });
  });

  it("rejects an empty update", () => {
    expect(updateUserSchema.safeParse({}).success).toBe(false);
  });
});

describe("resetPassword", () => {
  it("returns a new password once and revokes every session", async () => {
    const { password } = await resetPassword("boss");
    const { data } = m.update.mock.calls[0]![0];
    expect(data).toMatchObject({ mustChangePassword: true, sessionVersion: { increment: 1 } });
    expect(await verifyPassword(password, data.passwordHash)).toBe(true);
    expect(m.publishSessionRevoked).toHaveBeenCalledWith({ userId: "boss" });
  });

  it("returns 404 for an unknown user", async () => {
    m.update.mockRejectedValue(Object.assign(new Error("missing"), { code: "P2025" }));
    await expect(resetPassword("ghost")).rejects.toMatchObject({ status: 404 });
  });
});

describe("changeOwnPassword", () => {
  it("changes the password and revokes every session", async () => {
    m.findUnique.mockResolvedValue({ passwordHash: await hashPassword("old-pass") });
    await changeOwnPassword("u1", { currentPassword: "old-pass", newPassword: "new-pass-1" });
    const { data } = m.update.mock.calls[0]![0];
    expect(data).toMatchObject({ mustChangePassword: false, sessionVersion: { increment: 1 } });
    expect(await verifyPassword("new-pass-1", data.passwordHash)).toBe(true);
    expect(m.publishSessionRevoked).toHaveBeenCalledWith({ userId: "u1" });
  });

  it("rejects an unchanged password", async () => {
    m.findUnique.mockResolvedValue({ passwordHash: await hashPassword("same-pass") });
    const same = changeOwnPassword("u2", { currentPassword: "same-pass", newPassword: "same-pass" });
    await expect(same).rejects.toMatchObject({ status: 400 });
    expect(m.update).not.toHaveBeenCalled();
  });

  it("answers 400 to a wrong current password, then 429 after 5 tries", async () => {
    m.findUnique.mockResolvedValue({ passwordHash: await hashPassword("old-pass") });
    const guess = () => changeOwnPassword("u3", { currentPassword: "nope", newPassword: "new-pass-1" });
    for (let i = 0; i < 5; i++) await expect(guess()).rejects.toMatchObject({ status: 400 });
    await expect(guess()).rejects.toMatchObject({ status: 429 });
    expect(m.update).not.toHaveBeenCalled();
  });
});
