// Next.js calls register() once per server runtime at startup. The scheduler needs
// Prisma and timers, so it only starts in the Node.js runtime (never in Edge/middleware).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startScheduler } = await import("@/lib/scheduler");
    startScheduler();
  }
}
