// Creates the first ADMIN on a new server, or recovers a locked-out one with --reset.
// Everyone else is created in the app at /admin. Plain Node, so it also runs in Docker.
//   npm run user:create-admin -- --email it@congty.vn --name "Quản trị"
//   npm run user:create-admin -- --email it@congty.vn --reset
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const { values } = parseArgs({
  options: { email: { type: "string" }, name: { type: "string" }, reset: { type: "boolean", default: false } },
});
const email = values.email?.trim().toLowerCase();
if (!email || !/^[^@\s]+@[^@\s]+$/.test(email) || (!values.reset && !values.name?.trim())) {
  console.error('Usage: npm run user:create-admin -- --email <email> --name "<name>"   (or --email <email> --reset)');
  process.exit(1);
}

const db = new PrismaClient();
try {
  const password = randomBytes(12).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });

  if (values.reset) {
    if (!existing) throw new Error("No user with this email.");
    await db.user.update({
      where: { email },
      data: { passwordHash, role: "ADMIN", active: true, mustChangePassword: true, sessionVersion: { increment: 1 } },
    });
  } else {
    if (existing) throw new Error("This email already has an account. Use --reset to make it an ADMIN with a new password.");
    await db.user.create({
      data: { email, name: values.name.trim(), role: "ADMIN", passwordHash, mustChangePassword: true },
    });
  }
  console.log(`ADMIN ${email} is ready. One-time password (must be changed at first sign-in): ${password}`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
