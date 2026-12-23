// Field checks for the forms. The server validates again.
import { FORM_TEXT } from "@/lib/ui-text";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailError(value: string): string | null {
  const email = value.trim();
  if (!email) return FORM_TEXT.emailMissing;
  return EMAIL.test(email) ? null : FORM_TEXT.emailInvalid;
}

export type LoginErrors = { email: string | null; password: string | null };

// Spaces are valid password characters, so the password is not trimmed.
export function loginErrors(email: string, password: string): LoginErrors {
  return { email: emailError(email), password: password ? null : FORM_TEXT.passwordMissing };
}
