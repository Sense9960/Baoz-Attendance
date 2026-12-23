import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getPlatformProxy = vi.hoisted(() => vi.fn());
vi.mock("wrangler", () => ({ getPlatformProxy }));

import { DEV_TICK_MS, startDevRuntime } from "./dev-runtime";

const globals = globalThis as Record<string, unknown>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("DEV_RUNTIME_A", undefined);
  vi.stubEnv("DEV_RUNTIME_B", "from shell");
  getPlatformProxy.mockResolvedValue({ env: { DB: "local d1", DEV_RUNTIME_A: "a", DEV_RUNTIME_B: "b", OFFICE: {} } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  delete globals.officeD1;
  delete globals.officeSchedulerTick;
});

describe("startDevRuntime", () => {
  it("provides the local D1 and the wrangler settings, without overriding the environment", async () => {
    await startDevRuntime();
    expect(globals.officeD1).toBe("local d1");
    expect(process.env.DEV_RUNTIME_A).toBe("a");
    expect(process.env.DEV_RUNTIME_B).toBe("from shell");
  });

  it("runs the scheduler on an interval and survives a failing tick", async () => {
    const tick = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue(null);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    globals.officeSchedulerTick = tick;
    await startDevRuntime();
    expect(tick).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(DEV_TICK_MS * 2);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
