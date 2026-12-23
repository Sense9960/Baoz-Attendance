import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "./password";

const findUnique = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ db: { user: { findUnique } } }));

import { verifyCredentials } from "./credentials";

describe("verifyCredentials", () => {
  beforeEach(async () => {
    findUnique.mockReset();
    findUnique.mockResolvedValue({
      id: "u1",
      name: "Anh Minh",
      email: "boss@congty.vn",
      role: "BOSS",
      active: true,
      sessionVersion: 3,
      passwordHash: await hashPassword("right-pass"),
    });
  });

  it("returns the user with role on the right password", async () => {
    const user = await verifyCredentials({ email: " Boss@CongTy.vn ", password: "right-pass" });
    expect(user).toEqual({ id: "u1", name: "Anh Minh", email: "boss@congty.vn", role: "BOSS", sessionVersion: 3 });
    expect(findUnique).toHaveBeenCalledWith({ where: { email: "boss@congty.vn" } });
  });

  it("returns null on a wrong password", async () => {
    expect(await verifyCredentials({ email: "boss@congty.vn", password: "nope" })).toBeNull();
  });

  it("returns null for a locked account even with the right password", async () => {
    findUnique.mockResolvedValue({ ...(await findUnique()), active: false });
    expect(await verifyCredentials({ email: "boss@congty.vn", password: "right-pass" })).toBeNull();
  });

  it("returns null for an unknown email", async () => {
    findUnique.mockResolvedValue(null);
    expect(await verifyCredentials({ email: "x@congty.vn", password: "right-pass" })).toBeNull();
  });

  it("returns null without hitting the DB when input is invalid", async () => {
    expect(await verifyCredentials({ email: "not-an-email", password: "x" })).toBeNull();
    expect(await verifyCredentials(undefined)).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });
});
