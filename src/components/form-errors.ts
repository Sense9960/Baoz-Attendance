// Field checks for the forms. The server validates again.
import { createUserSchema } from "@/lib/account-contract";
import { FORM_TEXT } from "@/lib/ui-text";


export function emailError(value: string): string | null {
  const email = value.trim();
  if (!email) return FORM_TEXT.emailMissing;
  // The server's own rule, so nothing passes here only to be refused there.
  return createUserSchema.shape.email.safeParse(email).success ? null : FORM_TEXT.emailInvalid;
}

export type LoginErrors = { email: string | null; password: string | null };

// Spaces are valid password characters, so the password is not trimmed.
export function loginErrors(email: string, password: string): LoginErrors {
  return { email: emailError(email), password: password ? null : FORM_TEXT.passwordMissing };
}
