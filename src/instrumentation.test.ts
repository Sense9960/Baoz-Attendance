import { afterEach, describe, expect, it, vi } from "vitest";

const startScheduler = vi.hoisted(() => vi.fn());
vi.mock("@/lib/scheduler", () => ({ startScheduler }));

import { register } from "./instrumentation";

const original = process.env.NEXT_RUNTIME;
afterEach(() => {
  if (original === undefined) delete process.env.NEXT_RUNTIME;
  else process.env.NEXT_RUNTIME = original;
  startScheduler.mockClear();
});

describe("register", () => {
  it("starts the scheduler in the Node.js runtime", async () => {
    process.env.NEXT_RUNTIME = "nodejs";
    await register();
    expect(startScheduler).toHaveBeenCalledTimes(1);
  });

  it("does nothing in the Edge runtime", async () => {
    process.env.NEXT_RUNTIME = "edge";
    await register();
    expect(startScheduler).not.toHaveBeenCalled();
  });
});
