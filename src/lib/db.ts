import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "@prisma/client";
import { withFixedColumnTypes } from "@/lib/d1-column-types";

type D1Binding = ConstructorParameters<typeof PrismaD1>[0];

// The D1 binding only exists inside the Worker: worker.ts puts it on globalThis when the
// Durable Object starts (lib/server-state.ts), before Next.js loads. So the client is created on first use.
const globalForDb = globalThis as unknown as { officeD1?: D1Binding; prisma?: PrismaClient };

function client(): PrismaClient {
  if (!globalForDb.officeD1) throw new Error("No D1 binding: run the app with `npm run cf:dev`, not `next dev`");
  return (globalForDb.prisma ??= new PrismaClient({
    adapter: withFixedColumnTypes(new PrismaD1(globalForDb.officeD1)),
  }));
}

export const db = new Proxy({} as PrismaClient, {
  get(_target, key) {
    const target = client();
    const value: unknown = Reflect.get(target, key);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
