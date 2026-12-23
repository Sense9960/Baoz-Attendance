import { afterEach, describe, expect, it, vi } from "vitest";
import { createUserSchema } from "@/lib/account-contract";
import { COMMON_TEXT } from "@/lib/ui-text";
import { adminErrorMessage, upsertReveal } from "./admin-logic";
import { apiJson } from "./api-client";
import { emailError } from "./form-errors";
import { meetingErrorMessage } from "./meeting-logic";
import { watchErrorMessage } from "./watch-logic";

afterEach(() => vi.unstubAllGlobals());

describe("no network", () => {
  it("is reported as status 0 with a Vietnamese message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(apiJson("/api/x")).rejects.toMatchObject({ status: 0, message: COMMON_TEXT.offline });
  });

  it("says so in every error helper", () => {
    expect(adminErrorMessage(0, COMMON_TEXT.offline)).toBe(COMMON_TEXT.offline);
    expect(meetingErrorMessage(0)).toBe(COMMON_TEXT.offline);
    expect(watchErrorMessage(0)).toBe(COMMON_TEXT.offline);
  });
});

describe("email check", () => {
  it("agrees with the server", () => {
    const samples = ["a@b.c", "a@b.co", " A@B.VN ", "nguyễn@congty.vn", "a..b@c.vn", ".a@c.vn", "a@-c.vn", "a+x@c.com.vn", "a@c", "a b@c.vn", `${"a".repeat(250)}@c.vn`];
    for (const sample of samples) {
      expect([sample, emailError(sample) === null]).toEqual([sample, createUserSchema.shape.email.safeParse(sample).success]);
    }
  });
});

describe("upsertReveal", () => {
  const row = (id: string, password: string) => ({ user: { id }, password }) as Parameters<typeof upsertReveal>[1];

  it("keeps the passwords of other people and replaces the same person's old one", () => {
    const two = upsertReveal([row("a", "1")], row("b", "2"));
    expect(two.map((r) => r.password)).toEqual(["2", "1"]);
    expect(upsertReveal(two, row("a", "3")).map((r) => r.password)).toEqual(["3", "2"]);
  });
});
