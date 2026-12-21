import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => vi.fn());

vi.mock("next-auth", () => ({
  default: () => ({ handlers: {}, auth: authMock, signIn: vi.fn(), signOut: vi.fn() }),
}));
vi.mock("next-auth/providers/credentials", () => ({ default: (options: unknown) => options }));
vi.mock("@/lib/db", () => ({ db: {} }));

import { requireRole } from "./index";
import { HttpError } from "@/lib/http";

function sessionFor(role: "BOSS" | "STAFF" | "ADMIN") {
  return { user: { id: "u1", name: "Test", email: "t@congty.vn", role } };
}

describe("requireRole", () => {
  beforeEach(() => authMock.mockReset());

  it("throws 401 when signed out", async () => {
    authMock.mockResolvedValue(null);
    await expect(requireRole()).rejects.toMatchObject({ status: 401 });
  });

  it("throws 403 when STAFF tries a BOSS/ADMIN action", async () => {
    authMock.mockResolvedValue(sessionFor("STAFF"));
    const err = await requireRole("BOSS", "ADMIN").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({ status: 403 });
  });

  it("returns the user when the role matches", async () => {
    authMock.mockResolvedValue(sessionFor("BOSS"));
    await expect(requireRole("BOSS", "ADMIN")).resolves.toEqual({
      id: "u1",
      name: "Test",
      email: "t@congty.vn",
      role: "BOSS",
    });
  });

  it("accepts any signed-in user when called without roles", async () => {
    authMock.mockResolvedValue(sessionFor("STAFF"));
    await expect(requireRole()).resolves.toMatchObject({ role: "STAFF" });
  });
});
