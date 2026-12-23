import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Runs public/sw.js with a fake `self` and returns the options of the shown notification.
async function push(payload: object): Promise<{ tag?: string }> {
  const handlers: Record<string, (e: unknown) => void> = {};
  let shown: { tag?: string } = {};
  const self = {
    addEventListener: (type: string, fn: (e: unknown) => void) => (handlers[type] = fn),
    registration: { showNotification: async (_title: string, options: { tag?: string }) => void (shown = options) },
  };
  new Function("self", readFileSync(path.resolve("public/sw.js"), "utf8"))(self);
  handlers.push!({ data: { json: () => payload }, waitUntil: () => {} });
  return shown;
}

describe("sw.js push", () => {
  it("uses the tag of the payload so different notifications do not replace each other", async () => {
    expect((await push({ title: "a", tag: "meeting-u1" })).tag).toBe("meeting-u1");
  });

  it("falls back to the common tag", async () => {
    expect((await push({ title: "a" })).tag).toBe("presence-available");
  });
});
