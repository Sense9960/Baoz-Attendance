// Pure checks for the change-password form. The server validates again.
import { newPasswordSchema, PASSWORD_MIN_LENGTH } from "@/lib/account-contract";
import { ACCOUNT_TEXT } from "@/lib/ui-text";

export function passwordFormError(current: string, next: string, confirm: string): string | null {
  if (next.length < PASSWORD_MIN_LENGTH) return ACCOUNT_TEXT.tooShort(PASSWORD_MIN_LENGTH);
  if (!newPasswordSchema.safeParse(next).success) return ACCOUNT_TEXT.tooLong;
  if (next !== confirm) return ACCOUNT_TEXT.mismatch;
  if (next === current) return ACCOUNT_TEXT.unchanged;
  return null;
}

export type PasswordField = "current" | "next" | "confirm";

// The message for each field; empty object = ready to send. Missing fields come first.
export function passwordFieldErrors(values: Record<PasswordField, string>): Partial<Record<PasswordField, string>> {
  const errors: Partial<Record<PasswordField, string>> = {};
  if (!values.current) errors.current = ACCOUNT_TEXT.currentMissing;
  if (!values.next) errors.next = ACCOUNT_TEXT.nextMissing;
  if (!values.confirm) errors.confirm = ACCOUNT_TEXT.confirmMissing;
  if (Object.keys(errors).length > 0) return errors;

  const problem = passwordFormError(values.current, values.next, values.confirm);
  if (!problem) return {};
  return problem === ACCOUNT_TEXT.mismatch ? { confirm: problem } : { next: problem };
}
