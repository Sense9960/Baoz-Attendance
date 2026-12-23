// In-process scheduler (started once from instrumentation.ts). Every 30 s one tick:
//  1. auto-off: once per local day, at/after AUTO_OFF_TIME (Asia/Ho_Chi_Minh), every
//     status not OFF and not changed since today's cutoff becomes OFF;
//  2. expiry: statuses whose `until` passed revert to the user's defaultStatus;
//  3. "Xin gặp" outcomes older than 2 hours are deleted.
// 1 and 2 go through setPresence() (via helpers in lib/presence.ts), so SSE (and push,
// step 9) fire exactly as for a manual change. Logs carry messages only — no notes,
// no watchers, no user ids.
import { purgeResolvedMeetings } from "@/lib/meeting";
import {
  autoOffPresenceIfDue,
  expirePresenceIfDue,
  findAutoOffUserIds,
  findExpiredPresenceUserIds,
} from "@/lib/presence";

export const SCHEDULER_INTERVAL_MS = 30_000;
export const APP_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const DEFAULT_AUTO_OFF_TIME = "19:00";

const MINUTE_MS = 60_000;

// "HH:mm" (or "H:mm") → minutes after local midnight; empty/unset → default 19:00;
// anything else → null (auto-off disabled).
export function parseAutoOffTime(value: string | undefined): number | null {
  const raw = value?.trim() || DEFAULT_AUTO_OFF_TIME;
  const m = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export type LocalDateTime = {
  date: string; // YYYY-MM-DD in `timeZone`
  minutes: number; // minutes after local midnight
  offsetMs: number; // local wall clock − UTC at `now`
};

// Wall-clock date/time of `now` in `timeZone`, independent of the server's TZ.
export function localDateTimeParts(now: Date, timeZone: string = APP_TIME_ZONE): LocalDateTime {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)!.value);
  const [y, mo, d, h, mi, s] = [get("year"), get("month"), get("day"), get("hour"), get("minute"), get("second")];
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  const nowSeconds = Math.floor(now.getTime() / 1000) * 1000;
  return {
    date: `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    minutes: h * 60 + mi,
    offsetMs: wallAsUtc - nowSeconds,
  };
}

// Today's cutoff instant (UTC) for a local "minutes after midnight" in `timeZone`.
// Uses the offset at `now`; exact for Asia/Ho_Chi_Minh (no DST).
export function localCutoff(now: Date, offMinutes: number, timeZone: string = APP_TIME_ZONE): Date {
  const local = localDateTimeParts(now, timeZone);
  const [y, mo, d] = local.date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, mo - 1, d) + offMinutes * MINUTE_MS - local.offsetMs);
}

// Auto-off is due when local time >= the configured time and it has not run today.
export function shouldAutoOff(
  now: Date,
  lastRunDate: string | null,
  offMinutes: number | null,
  timeZone: string = APP_TIME_ZONE,
): boolean {
  if (offMinutes === null) return false;
  const local = localDateTimeParts(now, timeZone);
  return local.minutes >= offMinutes && local.date !== lastRunDate;
}

type SchedulerState = {
  timer: ReturnType<typeof setInterval> | null;
  running: boolean;
  lastAutoOffDate: string | null; // local date of the last successful auto-off (in memory)
  warnedAutoOffValue: string | null;
};

// Singleton on globalThis: HMR or a second register() call must not start a second interval.
const globalForScheduler = globalThis as unknown as { presenceScheduler?: SchedulerState };

function state(): SchedulerState {
  return (globalForScheduler.presenceScheduler ??= {
    timer: null,
    running: false,
    lastAutoOffDate: null,
    warnedAutoOffValue: null,
  });
}

function logError(what: string, err: unknown): void {
  console.error(what, err instanceof Error ? err.message : err);
}

function autoOffMinutesFromEnv(): number | null {
  const value = process.env.AUTO_OFF_TIME;
  const minutes = parseAutoOffTime(value);
  const s = state();
  if (minutes === null && s.warnedAutoOffValue !== value) {
    s.warnedAutoOffValue = value ?? null;
    console.warn(`AUTO_OFF_TIME "${value}" is not HH:mm; daily auto-off is disabled`);
  }
  return minutes;
}

export type TickResult = { expired: number; autoOff: number; autoOffRan: boolean };

// Runs `fn` per id; one failing user does not stop the others.
async function forEachUser(
  ids: string[],
  fn: (id: string) => Promise<unknown | null>,
  what: string,
): Promise<{ changed: number; failed: number }> {
  let changed = 0;
  let failed = 0;
  for (const id of ids) {
    try {
      if ((await fn(id)) !== null) changed++;
    } catch (err) {
      failed++;
      logError(what, err);
    }
  }
  return { changed, failed };
}

// One scheduler tick: auto-off (if due), expiry, then the meeting cleanup. Never throws: each phase catches
// and logs on its own.
export async function runSchedulerTick(now: Date = new Date()): Promise<TickResult> {
  const result: TickResult = { expired: 0, autoOff: 0, autoOffRan: false };

  const s = state();
  const offMinutes = autoOffMinutesFromEnv();
  if (shouldAutoOff(now, s.lastAutoOffDate, offMinutes)) {
    try {
      const cutoff = localCutoff(now, offMinutes!);
      const ids = await findAutoOffUserIds(cutoff);
      const { changed, failed } = await forEachUser(
        ids,
        (id) => autoOffPresenceIfDue(id, cutoff, now),
        "Scheduler auto-off failed",
      );
      result.autoOff = changed;
      // Only mark the day done when every user went through; otherwise retry next tick.
      if (failed === 0) {
        s.lastAutoOffDate = localDateTimeParts(now).date;
        result.autoOffRan = true;
      }
    } catch (err) {
      logError("Scheduler auto-off failed", err);
    }
  }

  // After auto-off: an expiry written first would get updatedAt >= cutoff and be skipped.
  try {
    const ids = await findExpiredPresenceUserIds(now);
    result.expired = (await forEachUser(ids, (id) => expirePresenceIfDue(id, now), "Scheduler expiry failed")).changed;
  } catch (err) {
    logError("Scheduler expiry failed", err);
  }

  try {
    await purgeResolvedMeetings(now);
  } catch (err) {
    logError("Scheduler meeting cleanup failed", err);
  }

  return result;
}

// Interval callback: skips when the previous tick is still running, never throws.
export async function safeSchedulerTick(now: Date = new Date()): Promise<TickResult | null> {
  const s = state();
  if (s.running) return null;
  s.running = true;
  try {
    return await runSchedulerTick(now);
  } catch (err) {
    logError("Scheduler tick failed", err);
    return null;
  } finally {
    s.running = false;
  }
}

// Idempotent: returns false if already started. Runs one tick right away (catches
// statuses that expired while the server was down), then every 30 s.
export function startScheduler(intervalMs: number = SCHEDULER_INTERVAL_MS): boolean {
  const s = state();
  if (s.timer) return false;
  s.timer = setInterval(() => void safeSchedulerTick(), intervalMs);
  s.timer.unref?.();
  void safeSchedulerTick();
  return true;
}

export function stopScheduler(): void {
  const s = state();
  if (s.timer) clearInterval(s.timer);
  s.timer = null;
}

// Test helper: forget in-memory state (timer must be stopped first).
export function resetSchedulerState(): void {
  stopScheduler();
  delete globalForScheduler.presenceScheduler;
}
