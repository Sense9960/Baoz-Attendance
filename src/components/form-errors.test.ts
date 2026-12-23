import { describe, expect, it } from "vitest";
import { FORM_TEXT } from "@/lib/ui-text";
import { emailError, loginErrors } from "./form-errors";

describe("emailError", () => {
  it("asks for a missing email", () => {
    expect(emailError("")).toBe(FORM_TEXT.emailMissing);
    expect(emailError("   ")).toBe(FORM_TEXT.emailMissing);
  });

  it("rejects text that is not an email", () => {
    for (const value of ["abc", "abc@", "@congty.vn", "a b@congty.vn", "abc@congty"]) {
      expect(emailError(value)).toBe(FORM_TEXT.emailInvalid);
    }
  });

  it("accepts an email, also with spaces around it", () => {
    expect(emailError("boss@congty.vn")).toBeNull();
    expect(emailError(" boss@congty.vn ")).toBeNull();
  });
});

describe("loginErrors", () => {
  it("asks for the password when only the email is filled in", () => {
    expect(loginErrors("boss@congty.vn", "")).toEqual({ email: null, password: FORM_TEXT.passwordMissing });
  });

  it("reports both fields when both are empty", () => {
    expect(loginErrors("", "")).toEqual({ email: FORM_TEXT.emailMissing, password: FORM_TEXT.passwordMissing });
  });

  it("passes a complete form, and keeps a password made of spaces", () => {
    expect(loginErrors("boss@congty.vn", "   ")).toEqual({ email: null, password: null });
  });
});
