import { afterEach, describe, expect, it, vi } from "vitest";

const registerSchedulerTick = vi.hoisted(() => vi.fn());
const startDevRuntime = vi.hoisted(() => vi.fn());
vi.mock("@/lib/scheduler", () => ({ registerSchedulerTick }));
vi.mock("@/lib/dev-runtime", () => ({ startDevRuntime }));

import { register } from "./instrumentation";

const original = process.env.NEXT_RUNTIME;
afterEach(() => {
  if (original === undefined) delete process.env.NEXT_RUNTIME;
  else process.env.NEXT_RUNTIME = original;
  registerSchedulerTick.mockClear();
  startDevRuntime.mockClear();
  vi.unstubAllEnvs();
});

describe("register", () => {
  it("registers the scheduler tick in the Node.js runtime", async () => {
    process.env.NEXT_RUNTIME = "nodejs";
    await register();
    expect(registerSchedulerTick).toHaveBeenCalledTimes(1);
  });

  it("starts the dev runtime under `next dev` only", async () => {
    process.env.NEXT_RUNTIME = "nodejs";
    vi.stubEnv("NODE_ENV", "production");
    await register();
    expect(startDevRuntime).not.toHaveBeenCalled();
    vi.stubEnv("NODE_ENV", "development");
    await register();
    expect(startDevRuntime).toHaveBeenCalledTimes(1);
  });

  it("does nothing in the Edge runtime", async () => {
    process.env.NEXT_RUNTIME = "edge";
    await register();
    expect(registerSchedulerTick).not.toHaveBeenCalled();
  });
});
