import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => vi.fn());
const findUnique = vi.hoisted(() => vi.fn());

vi.mock("next-auth", () => ({
  default: () => ({ handlers: {}, auth: authMock, signIn: vi.fn(), signOut: vi.fn() }),
  CredentialsSignin: class extends Error {},
}));
vi.mock("next-auth/providers/credentials", () => ({ default: (options: unknown) => options }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique } } }));

import { getSessionUser, requireRole } from "./index";
import { HttpError } from "@/lib/http";

type Role = "BOSS" | "STAFF" | "ADMIN" | "SECRETARY";

// The token always says BOSS / version 2: only the DB row decides.
function signIn(role: Role, row: Record<string, unknown> = {}) {
  authMock.mockResolvedValue({ user: { id: "u1", name: "Old", email: "t@congty.vn", role: "BOSS", sessionVersion: 2 } });
  findUnique.mockResolvedValue({
    id: "u1",
    name: "Test",
    email: "t@congty.vn",
    role,
    active: true,
    sessionVersion: 2,
    mustChangePassword: false,
    ...row,
  });
}

beforeEach(() => {
  authMock.mockReset();
  findUnique.mockReset();
});

describe("getSessionUser", () => {
  it("returns null without a DB query when signed out", async () => {
    authMock.mockResolvedValue(null);
    expect(await getSessionUser()).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("treats deleted, locked and outdated sessions as signed out", async () => {
    signIn("BOSS");
    findUnique.mockResolvedValue(null);
    expect(await getSessionUser()).toBeNull();
    signIn("BOSS", { active: false });
    expect(await getSessionUser()).toBeNull();
    signIn("BOSS", { sessionVersion: 3 });
    expect(await getSessionUser()).toBeNull();
  });

  it("returns name and role from the DB, not from the token", async () => {
    signIn("STAFF");
    expect(await getSessionUser()).toEqual({
      id: "u1",
      name: "Test",
      email: "t@congty.vn",
      role: "STAFF",
      mustChangePassword: false,
    });
  });
});

describe("requireRole", () => {
  it("throws 401 when signed out", async () => {
    authMock.mockResolvedValue(null);
    await expect(requireRole()).rejects.toMatchObject({ status: 401 });
  });

  it("throws 403 for a BOSS demoted to STAFF while still holding a BOSS token", async () => {
    signIn("STAFF");
    const err = await requireRole("BOSS", "ADMIN").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({ status: 403 });
  });

  it("returns the user when the role matches", async () => {
    signIn("BOSS");
    await expect(requireRole("BOSS", "ADMIN")).resolves.toMatchObject({ id: "u1", role: "BOSS" });
  });

  it("accepts any signed-in user when called without roles", async () => {
    signIn("STAFF");
    await expect(requireRole()).resolves.toMatchObject({ role: "STAFF" });
  });

  it("throws 403 until an admin-issued password is changed", async () => {
    signIn("ADMIN", { mustChangePassword: true });
    await expect(requireRole()).rejects.toMatchObject({ status: 403 });
    await expect(requireRole("ADMIN")).rejects.toMatchObject({ status: 403 });
    expect(await getSessionUser()).toMatchObject({ mustChangePassword: true });
  });
});
