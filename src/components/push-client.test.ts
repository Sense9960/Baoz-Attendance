import { afterEach, describe, expect, it, vi } from "vitest";
import { ensurePushSubscription } from "./push-client";

afterEach(() => vi.unstubAllGlobals());

describe("ensurePushSubscription without a service worker (dev server)", () => {
  it("fails instead of waiting for serviceWorker.ready forever", async () => {
    const notification = { permission: "granted" };
    vi.stubGlobal("window", { PushManager: {}, Notification: notification });
    vi.stubGlobal("Notification", notification);
    vi.stubGlobal("navigator", {
      serviceWorker: { getRegistration: async () => undefined, ready: new Promise(() => {}) },
    });
    vi.stubGlobal("fetch", async () => Response.json({ publicKey: "abc" }));

    await expect(ensurePushSubscription()).resolves.toBe("failed");
  });
});
