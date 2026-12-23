import { beforeEach, describe, expect, it, vi } from "vitest";

const verifyCredentials = vi.hoisted(() => vi.fn());
vi.mock("next-auth", () => ({ CredentialsSignin: class extends Error {} }));
vi.mock("@/lib/auth/credentials", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./credentials")>()),
  verifyCredentials,
}));
vi.mock("@/lib/db", () => ({ db: {} }));

import { authorizeLogin, clientIp, createLoginThrottles, LoginThrottledError } from "./login";

const from = (ip?: string) => new Request("http://localhost", { headers: ip ? { "x-forwarded-for": ip } : {} });
const creds = (email: string) => ({ email, password: "guess" });

let throttles = createLoginThrottles();
beforeEach(() => {
  throttles = createLoginThrottles();
  verifyCredentials.mockReset();
  verifyCredentials.mockResolvedValue(null);
});

describe("clientIp", () => {
  it("uses the entry added by our own proxy, not the client-supplied ones", () => {
    expect(clientIp(from("6.6.6.6, 10.0.0.5"))).toBe("10.0.0.5");
    expect(clientIp(from())).toBe("unknown");
  });
});

describe("authorizeLogin", () => {
  it("blocks the 6th wrong try without checking the password", async () => {
    for (let i = 0; i < 5; i++) expect(await authorizeLogin(creds("boss@congty.vn"), from("1.1.1.1"), throttles)).toBeNull();
    const err = authorizeLogin(creds(" BOSS@congty.vn "), from("1.1.1.1"), throttles);
    await expect(err).rejects.toBeInstanceOf(LoginThrottledError);
    expect(verifyCredentials).toHaveBeenCalledTimes(5);
    // Someone else in the same office is not affected.
    expect(await authorizeLogin(creds("nv1@congty.vn"), from("1.1.1.1"), throttles)).toBeNull();
  });

  it("counts parallel guesses too", async () => {
    const tries = Array.from({ length: 20 }, () => authorizeLogin(creds("boss@congty.vn"), from("1.1.1.1"), throttles));
    await Promise.allSettled(tries);
    expect(verifyCredentials).toHaveBeenCalledTimes(5);
  });

  it("limits one account guessed from many addresses", async () => {
    for (let i = 0; i < 30; i++) await authorizeLogin(creds("boss@congty.vn"), from(`2.2.2.${i}`), throttles);
    await expect(authorizeLogin(creds("boss@congty.vn"), from("3.3.3.3"), throttles)).rejects.toBeInstanceOf(
      LoginThrottledError,
    );
  });

  it("limits many accounts guessed from one address", async () => {
    for (let i = 0; i < 50; i++) await authorizeLogin(creds(`nv${i}@congty.vn`), from("4.4.4.4"), throttles);
    await expect(authorizeLogin(creds("boss@congty.vn"), from("4.4.4.4"), throttles)).rejects.toBeInstanceOf(
      LoginThrottledError,
    );
  });

  it("does not count successful sign-ins", async () => {
    verifyCredentials.mockResolvedValue({ id: "u1" });
    for (let i = 0; i < 60; i++) {
      expect(await authorizeLogin(creds("boss@congty.vn"), from("1.1.1.1"), throttles)).toEqual({ id: "u1" });
    }
  });
});
