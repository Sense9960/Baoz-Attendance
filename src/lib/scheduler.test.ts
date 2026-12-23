import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Status } from "@prisma/client";

// In-memory stand-in for the Prisma calls made by lib/presence.ts helpers.
type FakeUser = { id: string; showStatus: boolean; defaultStatus: Status };
type FakeRow = {
  userId: string;
  status: Status;
  note: string | null;
  until: Date | null;
  hidden: boolean;
  updatedAt: Date;
};

const store = vi.hoisted(() => ({
  users: [] as FakeUser[],
  rows: new Map<string, FakeRow>(),
  clock: new Date(0),
  findManyImpl: null as null | (() => Promise<unknown>),
}));

const upsert = vi.hoisted(() => vi.fn());
const findMany = vi.hoisted(() => vi.fn());
const purgeResolvedMeetings = vi.hoisted(() => vi.fn(async () => 0));

vi.mock("@/lib/meeting", () => ({ purgeResolvedMeetings }));
vi.mock("@/lib/db", () => ({
  db: {
    $queryRaw: vi.fn(async () => []), // takeWatcherIds: nobody watches in these tests
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const u = store.users.find((x) => x.id === where.id);
        if (!u) return null;
        const r = store.rows.get(u.id);
        return { ...u, presence: r ? { ...r } : null };
      }),
    },
    presenceStatus: {
      findUnique: vi.fn(async ({ where }: { where: { userId: string } }) => {
        const r = store.rows.get(where.userId);
        return r ? { ...r } : null;
      }),
      findMany,
      upsert,
    },
  },
}));

type Where = {
  until?: { lte: Date };
  status?: { not: Status };
  updatedAt?: { lt: Date };
};

findMany.mockImplementation(async ({ where }: { where: Where }) => {
  if (store.findManyImpl) return store.findManyImpl();
  return [...store.rows.values()]
    .filter((r) => (where.until ? r.until !== null && r.until <= where.until.lte : true))
    .filter((r) => (where.status ? r.status !== where.status.not : true))
    .filter((r) => (where.updatedAt ? r.updatedAt < where.updatedAt.lt : true))
    .map((r) => ({ userId: r.userId }));
});

upsert.mockImplementation(
  async ({ where, update }: { where: { userId: string }; update: Partial<FakeRow> }) => {
    const prev = store.rows.get(where.userId)!;
    const row = { ...prev, ...update, updatedAt: store.clock };
    store.rows.set(where.userId, row);
    const { userId: _u, ...rest } = row;
    void _u;
    return rest;
  },
);

import { onPresenceChange } from "./bus";
import {
  localCutoff,
  localDateTimeParts,
  parseAutoOffTime,
  resetSchedulerState,
  runSchedulerTick,
  safeSchedulerTick,
  SCHEDULER_INTERVAL_MS,
  shouldAutoOff,
  startScheduler,
} from "./scheduler";

// 2026-12-22 in Asia/Ho_Chi_Minh (UTC+7): 19:00 local = 12:00Z.
const AT_1859 = new Date("2026-12-22T11:59:00.000Z");
const AT_1900 = new Date("2026-12-22T12:00:00.000Z");
const AT_2000 = new Date("2026-12-22T13:00:00.000Z");
const NEXT_DAY_1900 = new Date("2026-12-23T12:00:00.000Z");
const MORNING = new Date("2026-12-22T02:00:00.000Z"); // 09:00 local

function row(userId: string, over: Partial<FakeRow> = {}): FakeRow {
  return { userId, status: "BUSY", note: "Họp", until: null, hidden: false, updatedAt: MORNING, ...over };
}

const events: unknown[] = [];
let unsub: () => void = () => {};

beforeEach(() => {
  resetSchedulerState();
  store.users = [
    { id: "boss", showStatus: true, defaultStatus: "AVAILABLE" },
    { id: "admin", showStatus: false, defaultStatus: "AVAILABLE" },
  ];
  store.rows.clear();
  store.findManyImpl = null;
  upsert.mockClear();
  findMany.mockClear();
  delete process.env.AUTO_OFF_TIME;
  events.length = 0;
  unsub = onPresenceChange((e) => void events.push(e));
});

afterEach(() => {
  unsub();
  resetSchedulerState();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete process.env.AUTO_OFF_TIME;
});

describe("parseAutoOffTime", () => {
  it("parses HH:mm and H:mm into minutes after midnight", () => {
    expect(parseAutoOffTime("19:00")).toBe(19 * 60);
    expect(parseAutoOffTime("7:05")).toBe(7 * 60 + 5);
    expect(parseAutoOffTime(" 23:59 ")).toBe(23 * 60 + 59);
  });

  it("defaults to 19:00 when unset or empty", () => {
    expect(parseAutoOffTime(undefined)).toBe(19 * 60);
    expect(parseAutoOffTime("")).toBe(19 * 60);
  });

  it("returns null for invalid values", () => {
    for (const v of ["24:00", "19:60", "19h", "abc", "19:0", "-1:00"]) expect(parseAutoOffTime(v)).toBeNull();
  });
});

describe("local time in Asia/Ho_Chi_Minh", () => {
  it("converts a UTC instant to the local date and minutes", () => {
    expect(localDateTimeParts(AT_1900)).toEqual({ date: "2026-12-22", minutes: 19 * 60, offsetMs: 7 * 3600_000 });
    // 18:30Z is already the next local day
    expect(localDateTimeParts(new Date("2026-12-22T18:30:00.000Z")).date).toBe("2026-12-23");
  });

  it("computes today's cutoff instant in UTC", () => {
    expect(localCutoff(AT_2000, 19 * 60)).toEqual(AT_1900);
  });

  it("shouldAutoOff: from the configured time, once per local day", () => {
    expect(shouldAutoOff(AT_1859, null, 19 * 60)).toBe(false);
    expect(shouldAutoOff(AT_1900, null, 19 * 60)).toBe(true);
    expect(shouldAutoOff(AT_2000, "2026-12-22", 19 * 60)).toBe(false);
    expect(shouldAutoOff(NEXT_DAY_1900, "2026-12-22", 19 * 60)).toBe(true);
    expect(shouldAutoOff(AT_2000, null, null)).toBe(false);
  });
});

describe("runSchedulerTick — expiry", () => {
  it("reverts expired statuses to defaultStatus through setPresence (note/until cleared, hidden kept)", async () => {
    store.rows.set("boss", row("boss", { until: new Date(MORNING.getTime() + 15 * 60_000), hidden: true }));
    store.clock = new Date(MORNING.getTime() + 16 * 60_000);
    const result = await runSchedulerTick(store.clock);
    expect(result.expired).toBe(1);
    expect(store.rows.get("boss")).toMatchObject({ status: "AVAILABLE", note: null, until: null, hidden: true });
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(events).toEqual([{ userId: "boss", showStatus: true }]); // SSE fired
  });

  it("leaves statuses whose until is still in the future untouched", async () => {
    store.rows.set("boss", row("boss", { until: new Date(MORNING.getTime() + 15 * 60_000) }));
    const result = await runSchedulerTick(new Date(MORNING.getTime() + 14 * 60_000));
    expect(result.expired).toBe(0);
    expect(upsert).not.toHaveBeenCalled();
    expect(store.rows.get("boss")!.status).toBe("BUSY");
  });

  it("skips a row that was already handled after the query (re-check)", async () => {
    store.rows.set("boss", row("boss", { until: MORNING }));
    store.findManyImpl = async () => {
      store.rows.set("boss", row("boss", { status: "AVAILABLE", until: null })); // handled by a read meanwhile
      return [{ userId: "boss" }];
    };
    const result = await runSchedulerTick(new Date(MORNING.getTime() + 60_000));
    expect(result.expired).toBe(0);
    expect(upsert).not.toHaveBeenCalled();
  });
});

describe("runSchedulerTick — auto-off", () => {
  beforeEach(() => {
    store.rows.set("boss", row("boss", { status: "BUSY", hidden: true }));
    store.rows.set("admin", row("admin", { status: "OFF", note: null }));
  });

  it("does not fire at 18:59 local", async () => {
    store.clock = AT_1859;
    const result = await runSchedulerTick(AT_1859);
    expect(result.autoOffRan).toBe(false);
    expect(store.rows.get("boss")!.status).toBe("BUSY");
  });

  it("fires at 19:00 local (12:00Z): OFF, note/until cleared, hidden kept; already-OFF skipped", async () => {
    store.clock = AT_1900;
    const result = await runSchedulerTick(AT_1900);
    expect(result).toMatchObject({ autoOff: 1, autoOffRan: true });
    expect(store.rows.get("boss")).toMatchObject({ status: "OFF", note: null, until: null, hidden: true });
    expect(upsert).toHaveBeenCalledTimes(1); // admin was already OFF
    expect(events).toEqual([{ userId: "boss", showStatus: true }]);
  });

  it("runs only once per local day, then again the next day", async () => {
    store.clock = AT_1900;
    await runSchedulerTick(AT_1900);
    // Boss works late: sets BUSY at 20:00 — later ticks that day leave it alone.
    store.rows.set("boss", row("boss", { status: "BUSY", updatedAt: AT_2000 }));
    upsert.mockClear();
    findMany.mockClear();
    store.clock = AT_2000;
    expect((await runSchedulerTick(AT_2000)).autoOffRan).toBe(false);
    expect(upsert).not.toHaveBeenCalled();

    store.clock = NEXT_DAY_1900;
    const next = await runSchedulerTick(NEXT_DAY_1900);
    expect(next).toMatchObject({ autoOff: 1, autoOffRan: true });
    expect(store.rows.get("boss")!.status).toBe("OFF");
  });

  it("after a restart past the cutoff, re-runs once but skips statuses changed after the cutoff", async () => {
    store.rows.set("boss", row("boss", { status: "AVAILABLE", updatedAt: new Date(AT_1900.getTime() + 60_000) }));
    store.clock = AT_2000;
    const result = await runSchedulerTick(AT_2000);
    expect(result).toMatchObject({ autoOff: 0, autoOffRan: true });
    expect(store.rows.get("boss")!.status).toBe("AVAILABLE");
  });

  it("turns off a status whose until is still running", async () => {
    store.rows.set("boss", row("boss", { until: new Date(AT_1900.getTime() + 30 * 60_000) }));
    store.clock = AT_1900;
    await runSchedulerTick(AT_1900);
    expect(store.rows.get("boss")).toMatchObject({ status: "OFF", until: null });
  });

  it("auto-offs before expiry, so a status expiring at the cutoff still ends OFF", async () => {
    store.rows.set("boss", row("boss", { until: AT_1900 }));
    store.clock = AT_1900;
    await runSchedulerTick(AT_1900);
    expect(store.rows.get("boss")!.status).toBe("OFF");
  });

  it("uses AUTO_OFF_TIME from the environment", async () => {
    process.env.AUTO_OFF_TIME = "18:30";
    store.clock = AT_1859;
    expect((await runSchedulerTick(AT_1859)).autoOffRan).toBe(true);
    expect(store.rows.get("boss")!.status).toBe("OFF");
  });

  it("an invalid AUTO_OFF_TIME disables auto-off and warns once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.AUTO_OFF_TIME = "7pm";
    store.clock = AT_2000;
    expect((await runSchedulerTick(AT_2000)).autoOffRan).toBe(false);
    await runSchedulerTick(AT_2000);
    expect(store.rows.get("boss")!.status).toBe("BUSY");
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("retries on the next tick when the auto-off query fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    store.findManyImpl = async () => {
      throw new Error("db down");
    };
    store.clock = AT_1900;
    expect((await runSchedulerTick(AT_1900)).autoOffRan).toBe(false);
    store.findManyImpl = null;
    expect((await runSchedulerTick(AT_1900)).autoOffRan).toBe(true);
    expect(store.rows.get("boss")!.status).toBe("OFF");
  });
});

describe("runSchedulerTick (meeting cleanup)", () => {
  it("purges old outcomes every tick, and a failure does not break the tick", async () => {
    const now = new Date("2026-12-22T03:00:00.000Z");
    await runSchedulerTick(now);
    expect(purgeResolvedMeetings).toHaveBeenCalledWith(now);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    purgeResolvedMeetings.mockRejectedValueOnce(new Error("db down"));
    await expect(runSchedulerTick(now)).resolves.toMatchObject({ expired: 0 });
    expect(error).toHaveBeenCalledWith("Scheduler meeting cleanup failed", "db down");
  });
});

describe("safeSchedulerTick / startScheduler", () => {
  it("swallows errors (logs the message only)", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    store.findManyImpl = async () => {
      throw new Error("db down");
    };
    await expect(runSchedulerTick(MORNING)).resolves.toMatchObject({ expired: 0 });
    await expect(safeSchedulerTick(MORNING)).resolves.not.toBeNull();
    expect(error).toHaveBeenCalledWith("Scheduler expiry failed", "db down");
  });

  it("does not overlap ticks", async () => {
    let release!: () => void;
    store.findManyImpl = () => new Promise((resolve) => (release = () => resolve([])));
    const first = safeSchedulerTick(MORNING);
    expect(await safeSchedulerTick(MORNING)).toBeNull(); // skipped while the first runs
    store.findManyImpl = null;
    release();
    await expect(first).resolves.not.toBeNull();
    await expect(safeSchedulerTick(MORNING)).resolves.not.toBeNull();
  });

  it("is idempotent: one interval, ticks immediately and every 30 s", async () => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
    expect(startScheduler()).toBe(true);
    expect(startScheduler()).toBe(false);
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(0);
    const afterStart = findMany.mock.calls.length;
    expect(afterStart).toBeGreaterThan(0); // immediate tick

    await vi.advanceTimersByTimeAsync(SCHEDULER_INTERVAL_MS);
    expect(findMany.mock.calls.length).toBeGreaterThan(afterStart);
  });

  it("keeps the singleton on globalThis across a module reload", async () => {
    vi.useFakeTimers();
    expect(startScheduler()).toBe(true);
    vi.resetModules();
    const reloaded = await import("./scheduler");
    expect(reloaded.startScheduler()).toBe(false);
  });
});
