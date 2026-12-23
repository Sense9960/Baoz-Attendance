import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { PresenceCard } from "@/lib/presence-contract";

const getPresenceList = vi.hoisted(() => vi.fn(async () => [] as PresenceCard[]));
const getPresenceCard = vi.hoisted(() => vi.fn());
const cardFor = vi.hoisted(() => vi.fn<(viewerId: string) => Partial<PresenceCard>>(() => ({})));
const listFor = vi.hoisted(() => vi.fn<(viewerId: string) => PresenceCard[]>(() => []));
vi.mock("@/lib/presence", () => ({
  getPresenceList,
  loadPresenceList: async () => (viewerId: string) => listFor(viewerId),
  loadPresenceCard: async (userId: string) => {
    const loaded = await getPresenceCard(userId);
    return (viewerId: string) => ({ ...loaded, ...cardFor(viewerId) });
  },
}));

import {
  meetingListenerCount,
  presenceListenerCount,
  publishBoardChange,
  publishMeetingChange,
  publishPresenceChange,
  publishSessionRevoked,
} from "./bus";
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
        isBoss: true,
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

  it("closes only the revoked user's stream and stops listening", async () => {
    const before = presenceListenerCount();
    const mine = createPresenceStream({ viewerId: "nv1" });
    const ac = new AbortController();
    const other = createPresenceStream({ viewerId: "nv2", signal: ac.signal });
    await readText(mine, "event: snapshot");
    await readText(other, "event: snapshot");
    publishSessionRevoked({ userId: "nv1" });
    expect(await readText(mine, "never")).toBe("");
    expect(presenceListenerCount()).toBe(before + 1);
    ac.abort();
    expect(presenceListenerCount()).toBe(before);
  });

  it("loads a changed card once for all streams, then masks it per viewer", async () => {
    getPresenceCard.mockReset();
    getPresenceCard.mockResolvedValue({ userId: "boss" });
    cardFor.mockImplementation((viewerId) => ({ note: `for ${viewerId}` }));
    const ac = new AbortController();
    const streams = ["nv1", "nv2", "nv3"].map((viewerId) => createPresenceStream({ viewerId, signal: ac.signal }));
    for (const stream of streams) await readText(stream, "event: snapshot");
    publishPresenceChange({ userId: "boss", showStatus: true });
    const texts = await Promise.all(streams.map((stream) => readText(stream, "event: update")));
    expect(texts.map((t) => /for nv\d/.exec(t)?.[0])).toEqual(["for nv1", "for nv2", "for nv3"]);
    expect(getPresenceCard).toHaveBeenCalledTimes(1);
    publishPresenceChange({ userId: "boss", showStatus: true }); // a new event loads again
    await Promise.all(streams.map((stream) => readText(stream, "event: update")));
    expect(getPresenceCard).toHaveBeenCalledTimes(2);
    cardFor.mockImplementation(() => ({}));
    ac.abort();
  });

  it("resends the snapshot when the people on the board change", async () => {
    const ac = new AbortController();
    const stream = createPresenceStream({ viewerId: "nv1", signal: ac.signal });
    await readText(stream, "event: snapshot");
    publishBoardChange();
    expect(await readText(stream, "event: snapshot")).toContain('"cards":[]');
    ac.abort();
  });

  it("does not subscribe when the request is already aborted", () => {
    const before = presenceListenerCount();
    const ac = new AbortController();
    ac.abort();
    createPresenceStream({ viewerId: "nv1", signal: ac.signal });
    expect(presenceListenerCount()).toBe(before);
  });

  it("forwards a meeting change only to viewers listed in userIds, without the list", async () => {
    getPresenceCard.mockResolvedValue({ userId: "boss" });
    const acIn = new AbortController();
    const acOut = new AbortController();
    const inside = createPresenceStream({ viewerId: "nv1", signal: acIn.signal });
    const outside = createPresenceStream({ viewerId: "nv9", signal: acOut.signal });
    await readText(inside, "event: snapshot");
    await readText(outside, "event: snapshot");

    publishMeetingChange({ targetId: "boss", userIds: ["boss", "nv1"] });
    publishPresenceChange({ userId: "boss", showStatus: true });

    expect(await readText(inside, "event: meeting")).toBe(
      'event: meeting\ndata: {"type":"meeting","targetId":"boss"}\n\n',
    );
    // The outsider's next message is the presence update, not the meeting event.
    const text = await readText(outside, "event: update");
    expect(text).not.toContain("meeting");
    acIn.abort();
    acOut.abort();
  });

  it("subscribes to meeting changes and unsubscribes on abort", async () => {
    const before = meetingListenerCount();
    const ac = new AbortController();
    const stream = createPresenceStream({ viewerId: "nv1", signal: ac.signal });
    await readText(stream, "event: snapshot");
    expect(meetingListenerCount()).toBe(before + 1);
    ac.abort();
    expect(meetingListenerCount()).toBe(before);
  });
});
