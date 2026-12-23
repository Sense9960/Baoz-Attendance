// `npm run dev` only: gives `next dev` what worker.ts gives the app on Cloudflare, i.e. the
// local D1 database, the settings in wrangler.jsonc and a scheduler tick every 30 s.
// Loaded by instrumentation.ts when NODE_ENV is "development", so it is never deployed.
import { runAlarmTick, startServerState } from "@/lib/server-state";

export const DEV_TICK_MS = 30_000;

export async function startDevRuntime(): Promise<void> {
  // webpackIgnore: wrangler is a command-line tool and must not be bundled.
  const { getPlatformProxy } = (await import(/* webpackIgnore: true */ "wrangler")) as typeof import("wrangler");
  // Reads the same .wrangler/ folder as `npm run db:migrate` and `npm run cf:dev`.
  const { env } = await getPlatformProxy<Record<string, unknown>>();
  for (const [name, value] of Object.entries(env)) {
    if (typeof value === "string") process.env[name] ??= value;
  }
  startServerState(env.DB);
  setInterval(() => {
    runAlarmTick(async () => {}).catch((err) => {
      console.error("Scheduler tick failed", err instanceof Error ? err.message : err);
    });
  }, DEV_TICK_MS);
}
