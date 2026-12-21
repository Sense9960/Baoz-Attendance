import { afterEach, describe, expect, it, vi } from "vitest";
import {
  bus,
  MAX_BUS_LISTENERS,
  meetingListenerCount,
  onMeetingChange,
  onPresenceChange,
  presenceListenerCount,
  publishMeetingChange,
  publishPresenceChange,
} from "./bus";

const unsubs: (() => void)[] = [];
afterEach(() => {
  unsubs.splice(0).forEach((u) => u());
  vi.restoreAllMocks();
});

function subscribe(listener: Parameters<typeof onPresenceChange>[0]) {
  const unsub = onPresenceChange(listener);
  unsubs.push(unsub);
  return unsub;
}

describe("bus", () => {
  it("delivers a published change to every subscriber", () => {
    const a = vi.fn();
    const b = vi.fn();
    subscribe(a);
    subscribe(b);
    publishPresenceChange({ userId: "boss", showStatus: true });
    expect(a).toHaveBeenCalledWith({ userId: "boss", showStatus: true });
    expect(b).toHaveBeenCalledTimes(1);
  });

  it("stops delivering after unsubscribe (idempotent)", () => {
    const before = presenceListenerCount();
    const listener = vi.fn();
    const unsub = subscribe(listener);
    expect(presenceListenerCount()).toBe(before + 1);
    unsub();
    unsub();
    expect(presenceListenerCount()).toBe(before);
    publishPresenceChange({ userId: "boss", showStatus: true });
    expect(listener).not.toHaveBeenCalled();
  });

  it("isolates a throwing or rejecting listener", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const ok = vi.fn();
    subscribe(() => {
      throw new Error("boom");
    });
    subscribe(async () => {
      throw new Error("async boom");
    });
    subscribe(ok);
    expect(() => publishPresenceChange({ userId: "boss", showStatus: true })).not.toThrow();
    expect(ok).toHaveBeenCalledTimes(1);
    await new Promise((r) => setTimeout(r, 0));
    expect(error).toHaveBeenCalledTimes(2);
  });

  it("allows many SSE listeners", () => {
    expect(bus.getMaxListeners()).toBe(MAX_BUS_LISTENERS);
  });

  it("is a singleton on globalThis that survives a module reload", async () => {
    expect((globalThis as { presenceBus?: unknown }).presenceBus).toBe(bus);
    vi.resetModules();
    const reloaded = await import("./bus");
    expect(reloaded.bus).toBe(bus);

    const listener = vi.fn();
    subscribe(listener);
    reloaded.publishPresenceChange({ userId: "boss", showStatus: false });
    expect(listener).toHaveBeenCalledWith({ userId: "boss", showStatus: false });
  });

  it("keeps meeting and presence channels separate, with isolated listeners", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const before = meetingListenerCount();
    const presence = vi.fn();
    const meeting = vi.fn();
    subscribe(presence);
    const unsubA = onMeetingChange(() => {
      throw new Error("boom");
    });
    const unsubB = onMeetingChange(meeting);
    unsubs.push(unsubA, unsubB);
    expect(meetingListenerCount()).toBe(before + 2);

    publishMeetingChange({ targetId: "boss", userIds: ["boss", "nv1"] });
    expect(meeting).toHaveBeenCalledWith({ targetId: "boss", userIds: ["boss", "nv1"] });
    expect(presence).not.toHaveBeenCalled();

    unsubB();
    unsubB();
    expect(meetingListenerCount()).toBe(before + 1);
  });
});
