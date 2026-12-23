import { describe, expect, it } from "vitest";
import { ACCOUNT_TEXT } from "@/lib/ui-text";
import { passwordFieldErrors, passwordFormError } from "./account-logic";

describe("passwordFormError", () => {
  it("rejects short, too long, mismatched and unchanged passwords", () => {
    expect(passwordFormError("old-pass-1", "short", "short")).toBe(ACCOUNT_TEXT.tooShort(8));
    expect(passwordFormError("old-pass-1", "ạ".repeat(30), "ạ".repeat(30))).toBe(ACCOUNT_TEXT.tooLong);
    expect(passwordFormError("old-pass-1", "new-pass-1", "new-pass-2")).toBe(ACCOUNT_TEXT.mismatch);
    expect(passwordFormError("old-pass-1", "old-pass-1", "old-pass-1")).toBe(ACCOUNT_TEXT.unchanged);
  });

  it("accepts a valid change", () => {
    expect(passwordFormError("old-pass-1", "new-pass-1", "new-pass-1")).toBeNull();
  });
});

describe("passwordFieldErrors", () => {
  it("asks for every empty field before checking the rest", () => {
    expect(passwordFieldErrors({ current: "", next: "", confirm: "" })).toEqual({
      current: ACCOUNT_TEXT.currentMissing,
      next: ACCOUNT_TEXT.nextMissing,
      confirm: ACCOUNT_TEXT.confirmMissing,
    });
    expect(passwordFieldErrors({ current: "old-pass-1", next: "short", confirm: "" })).toEqual({
      confirm: ACCOUNT_TEXT.confirmMissing,
    });
  });

  it("puts each message under the field to fix", () => {
    expect(passwordFieldErrors({ current: "old-pass-1", next: "short", confirm: "short" })).toEqual({
      next: ACCOUNT_TEXT.tooShort(8),
    });
    expect(passwordFieldErrors({ current: "old-pass-1", next: "new-pass-1", confirm: "new-pass-2" })).toEqual({
      confirm: ACCOUNT_TEXT.mismatch,
    });
  });

  it("is empty when the form is ready to send", () => {
    expect(passwordFieldErrors({ current: "old-pass-1", next: "new-pass-1", confirm: "new-pass-1" })).toEqual({});
  });
});
