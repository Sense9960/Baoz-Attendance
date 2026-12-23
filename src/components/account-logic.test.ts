import { describe, expect, it } from "vitest";
import { ACCOUNT_TEXT } from "@/lib/ui-text";
import { passwordFormError } from "./account-logic";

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
