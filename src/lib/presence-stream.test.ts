import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { PresenceCard } from "@/lib/presence-contract";

const getPresenceList = vi.hoisted(() => vi.fn(async () => [] as PresenceCard[]));
const getPresenceCard = vi.hoisted(() => vi.fn());
vi.mock("@/lib/presence", () => ({ getPresenceList, getPresenceCard }));

import { presenceListenerCount, publishPresenceChange } from "./bus";
import { createPresenceStream, formatPresenceEvent, formatSseEvent, PING_INTERVAL_MS } from "./presence-stream";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function readText(stream: ReadableStream<Uint8Array>, untilIncludes: string): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (!text.includes(untilIncludes)) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  reader.releaseLock();
  return text;
}

describe("formatSseEvent", () => {
  it("writes event + one-line JSON data + blank line", () => {
    expect(formatSseEvent("ping", {})).toBe("event: ping\ndata: {}\n\n");
  });

  it("keeps a note with a newline on a single data line", () => {
    const out = formatPresenceEvent({
      type: "update",
      card: {
        userId: "boss",
        name: "A",
        title: null,
        status: "BUSY",
        note: "a\nb",
        until: null,
        hidden: false,
        updatedAt: "2026-12-22T03:00:00.000Z",
        watching: false,
      },
    });
    expect(out.startsWith("event: update\ndata: {")).toBe(true);
    expect(out.slice(0, -2).split("\n")).toHaveLength(2);
  });
});

describe("createPresenceStream", () => {
  it("pings every 25 s by default", async () => {
    vi.useFakeTimers();
    const ac = new AbortController();
    const stream = createPresenceStream({ viewerId: "nv1", signal: ac.signal });
    await readText(stream, "event: snapshot");
    const pending = readText(stream, "event: ping");
    await vi.advanceTimersByTimeAsync(PING_INTERVAL_MS);
    expect(await pending).toBe("event: ping\ndata: {}\n\n");
    ac.abort();
  });

  it("ignores updates for a user that no longer exists", async () => {
    getPresenceCard.mockRejectedValueOnce(new HttpError(404, "x"));
    getPresenceCard.mockResolvedValueOnce({ userId: "boss" });
    const ac = new AbortController();
    const stream = createPresenceStream({ viewerId: "nv1", signal: ac.signal });
    await readText(stream, "event: snapshot");
    publishPresenceChange({ userId: "gone", showStatus: true });
    publishPresenceChange({ userId: "boss", showStatus: true });
    const text = await readText(stream, "event: update");
    expect(text).toBe('event: update\ndata: {"type":"update","card":{"userId":"boss"}}\n\n');
    ac.abort();
  });

  it("does not subscribe when the request is already aborted", () => {
    const before = presenceListenerCount();
    const ac = new AbortController();
    ac.abort();
    createPresenceStream({ viewerId: "nv1", signal: ac.signal });
    expect(presenceListenerCount()).toBe(before);
  });
});
