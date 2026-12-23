// Creates the first ADMIN in D1, or recovers a locked-out one with --reset. Everyone else
// is created in the app at /admin. Writes to the local D1 of `cf:dev` unless --remote is given.
//   npm run user:create-admin -- --email it@congty.vn --name "Quản trị" [--remote]
//   npm run user:create-admin -- --email it@congty.vn --reset [--remote]
import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { join } from "node:path";
import { parseArgs } from "node:util";
import bcrypt from "bcryptjs";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    reset: { type: "boolean", default: false },
    remote: { type: "boolean", default: false },
  },
});
const email = values.email?.trim().toLowerCase();
const name = values.name?.trim();
if (!email || !/^[^@\s]+@[^@\s]+$/.test(email) || (!values.reset && !name)) {
  console.error(
    'Usage: npm run user:create-admin -- --email <email> --name "<name>" [--remote]   (or --email <email> --reset [--remote])',
  );
  process.exit(1);
}

const quote = (text) => `'${text.replaceAll("'", "''")}'`;
const password = randomBytes(12).toString("base64url");
const passwordHash = await bcrypt.hash(password, 10);
// Same text format as Prisma writes, so dates compare correctly.
const now = new Date().toISOString().replace("Z", "+00:00");

const sql = values.reset
  ? `UPDATE "User" SET "passwordHash" = ${quote(passwordHash)}, "role" = 'ADMIN', "active" = 1,
       "mustChangePassword" = 1, "sessionVersion" = "sessionVersion" + 1
     WHERE "email" = ${quote(email)} RETURNING "id";`
  : `INSERT INTO "User" ("id", "email", "name", "role", "passwordHash", "mustChangePassword", "createdAt")
     VALUES (${quote(randomUUID())}, ${quote(email)}, ${quote(name)}, 'ADMIN', ${quote(passwordHash)}, 1, ${quote(now)})
     ON CONFLICT ("email") DO NOTHING RETURNING "id";`;

const wrangler = join(import.meta.dirname, "../node_modules/wrangler/bin/wrangler.js");
const result = spawnSync(
  process.execPath,
  [wrangler, "d1", "execute", "office-status", values.remote ? "--remote" : "--local", "--json", "--command", sql],
  { encoding: "utf8", cwd: join(import.meta.dirname, "..") },
);

let rows;
try {
  rows = JSON.parse(result.stdout)[0].results;
} catch {
  console.error("wrangler d1 execute failed. Run the migrations first, and `wrangler login` for --remote.");
  console.error(result.stderr);
  process.exit(1);
}
if (rows.length === 0) {
  console.error(
    values.reset
      ? "No user with this email."
      : "This email already has an account. Use --reset to make it an ADMIN with a new password.",
  );
  process.exit(1);
}
console.log(`ADMIN ${email} is ready. One-time password (must be changed at first sign-in): ${password}`);
