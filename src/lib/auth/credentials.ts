import { z } from "zod";
import { db } from "@/lib/db";
import { verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";
import type { SessionUser } from "@/lib/auth/roles";

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});

export type VerifiedUser = SessionUser & { sessionVersion: number };

// Returns the user when email + password match and the account is not locked, otherwise
// null. Callers must not tell the cases apart. Throttling lives in login.ts.
export async function verifyCredentials(input: unknown): Promise<VerifiedUser | null> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return null;

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user) {
    await verifyAgainstDummy(parsed.data.password);
    return null;
  }

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok || !user.active) return null;

  return { id: user.id, name: user.name, email: user.email, role: user.role, sessionVersion: user.sessionVersion };
}
