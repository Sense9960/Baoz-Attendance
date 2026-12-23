import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const findExpired = vi.hoisted(() => vi.fn(async () => [] as string[]));
vi.mock("@/lib/presence", () => ({
  autoOffPresenceIfDue: vi.fn(),
  expirePresenceIfDue: vi.fn(),
  findAutoOffUserIds: vi.fn(async () => []),
  findExpiredPresenceUserIds: findExpired,
}));
vi.mock("@/lib/meeting", () => ({ purgeResolvedMeetings: vi.fn() }));

import { onPresenceChange, presenceListenerCount, publishPresenceChange } from "./bus";
import { registerSchedulerTick } from "./scheduler";
import { runAlarmTick, startServerState } from "./server-state";

const globals = globalThis as Record<string, unknown>;
const load = vi.fn(async () => registerSchedulerTick());

function clear() {
  for (const key of ["officeD1", "officeSchedulerTick", "prisma", "presenceScheduler"]) delete globals[key];
}
beforeEach(() => {
  clear();
  load.mockClear();
  findExpired.mockReset();
  findExpired.mockResolvedValue([]);
});
afterEach(clear);

describe("server state across Durable Object restarts", () => {
  it("loads Next.js once, then ticks directly", async () => {
    startServerState("d1");
    await runAlarmTick(load);
    await runAlarmTick(load);
    expect(load).toHaveBeenCalledTimes(1);
    expect(findExpired).toHaveBeenCalledTimes(2);
  });

  it("fails loudly when loading does not register the tick", async () => {
    await expect(runAlarmTick(async () => {})).rejects.toThrow("without registering");
  });

  it("keeps ticking in a new object when the old one died in the middle of a tick", async () => {
    startServerState("old");
    findExpired.mockReturnValueOnce(new Promise(() => {})); // the old object's query never returns
    void runAlarmTick(load);
    await vi.waitFor(() => expect(findExpired).toHaveBeenCalledTimes(1));
    await runAlarmTick(load);
    expect(findExpired).toHaveBeenCalledTimes(1); // still "running": skipped

    startServerState("new");
    await runAlarmTick(load);
    expect(findExpired).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledTimes(1); // instrumentation is not needed a second time
  });

  it("uses the new binding, and drops dead listeners while modules keep the same bus", () => {
    startServerState("old");
    globals.prisma = "old client";
    const dead = vi.fn();
    onPresenceChange(dead);

    startServerState("new");
    expect(globals.officeD1).toBe("new");
    expect(globals.prisma).toBeUndefined();
    expect(presenceListenerCount()).toBe(0);

    const live = vi.fn();
    const off = onPresenceChange(live);
    publishPresenceChange({ userId: "boss", showStatus: true });
    expect(live).toHaveBeenCalledTimes(1);
    expect(dead).not.toHaveBeenCalled();
    off();
  });
});
