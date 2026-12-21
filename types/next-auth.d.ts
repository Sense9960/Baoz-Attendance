import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role: Role;
  }

  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
}

// JWT fields `id` / `role` are read with runtime guards in lib/auth.config.ts.
