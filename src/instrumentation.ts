// Next.js calls register() once per server runtime at startup. The scheduler needs
// Prisma, so it only starts in the Node.js runtime (never in Edge/middleware).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerSchedulerTick } = await import("@/lib/scheduler");
    registerSchedulerTick();
    if (process.env.NODE_ENV === "development") {
      const { startDevRuntime } = await import("@/lib/dev-runtime");
      await startDevRuntime();
    }
  }
}
