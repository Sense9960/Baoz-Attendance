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
