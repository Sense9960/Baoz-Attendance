// State the app keeps on globalThis, and what worker.ts does with it. A Durable Object can be
// recreated (deploy, changed secret, restart) in an isolate that is still alive: globalThis
// and the loaded Next.js server survive, but timers, streams and queries of the old object
// are dead. So the constructor calls startServerState() to drop everything tied to them.

type ServerGlobals = {
  officeD1?: unknown; // D1 binding, read by lib/db.ts
  officeSchedulerTick?: () => Promise<unknown>; // set by lib/scheduler.ts once Next.js is loaded
  prisma?: unknown; // lib/db.ts
  presenceBus?: { removeAllListeners(): unknown }; // lib/bus.ts
  presenceScheduler?: unknown; // lib/scheduler.ts
};

const globals = globalThis as unknown as ServerGlobals;

export function startServerState(d1: unknown): void {
  globals.officeD1 = d1;
  delete globals.prisma; // holds the old binding
  delete globals.presenceScheduler; // `running` may be stuck at true
  globals.presenceBus?.removeAllListeners(); // emptied, not replaced: loaded modules hold this emitter
  // Kept: officeSchedulerTick (instrumentation.ts will not run again) and the sign-in throttle.
}

// One scheduler tick. If Next.js is not loaded yet, `loadServer` (any request) loads it first.
export async function runAlarmTick(loadServer: () => Promise<unknown>): Promise<void> {
  if (!globals.officeSchedulerTick) await loadServer();
  if (!globals.officeSchedulerTick) throw new Error("Next.js started without registering the scheduler");
  await globals.officeSchedulerTick();
}
