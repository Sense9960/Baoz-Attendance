import { afterEach, describe, expect, it, vi } from "vitest";

const registerSchedulerTick = vi.hoisted(() => vi.fn());
vi.mock("@/lib/scheduler", () => ({ registerSchedulerTick }));

import { register } from "./instrumentation";

const original = process.env.NEXT_RUNTIME;
afterEach(() => {
  if (original === undefined) delete process.env.NEXT_RUNTIME;
  else process.env.NEXT_RUNTIME = original;
  registerSchedulerTick.mockClear();
});

describe("register", () => {
  it("registers the scheduler tick in the Node.js runtime", async () => {
    process.env.NEXT_RUNTIME = "nodejs";
    await register();
    expect(registerSchedulerTick).toHaveBeenCalledTimes(1);
  });

  it("does nothing in the Edge runtime", async () => {
    process.env.NEXT_RUNTIME = "edge";
    await register();
    expect(registerSchedulerTick).not.toHaveBeenCalled();
  });
});
