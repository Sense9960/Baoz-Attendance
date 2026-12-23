import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { presenceListenerCount, publishPresenceChange } from "@/lib/bus";
import { HttpError } from "@/lib/http";
import type { PresenceCard } from "@/lib/presence-contract";

const requireRole = vi.hoisted(() => vi.fn());
const getPresenceList = vi.hoisted(() => vi.fn());
const getPresenceCard = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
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

import { GET } from "./route";

const NV1 = { id: "nv1", name: "Nhân viên 1", email: "nv1@congty.vn", role: "STAFF" };

function card(over: Partial<PresenceCard> = {}): PresenceCard {
  return {
    userId: "boss",
    name: "Anh Minh",
    title: "Giám đốc",
    status: "AVAILABLE",
    note: null,
    until: null,
    hidden: false,
    updatedAt: "2026-12-22T03:00:00.000Z",
    watching: false,
    isBoss: true,
    ...over,
  };
}

type Sse = { event?: string; data?: string; retry?: string };

// Reads the SSE body until `count` messages (blank-line separated) have arrived.
async function readMessages(res: Response, count: number): Promise<Sse[]> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (text.split("\n\n").length - 1 < count) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  reader.releaseLock();
  return text
    .split("\n\n")
    .filter(Boolean)
    .slice(0, count)
    .map((block) => {
      const msg: Sse = {};
      for (const line of block.split("\n")) {
        const i = line.indexOf(": ");
        const key = line.slice(0, i) as keyof Sse;
        msg[key] = line.slice(i + 2);
      }
      return msg;
    });
}

const flush = () => new Promise((r) => setTimeout(r, 0));

let controllers: AbortController[] = [];
function open() {
  const ac = new AbortController();
  controllers.push(ac);
  return GET(new Request("http://localhost/api/presence/stream", { signal: ac.signal }));
}

beforeEach(() => {
  requireRole.mockReset();
  getPresenceList.mockReset();
  getPresenceCard.mockReset();
  requireRole.mockResolvedValue(NV1);
  getPresenceList.mockResolvedValue([card({ status: "BUSY" })]);
  getPresenceCard.mockResolvedValue(card({ status: "DND" }));
});

afterEach(() => {
  controllers.forEach((c) => c.abort());
  controllers = [];
});

describe("GET /api/presence/stream", () => {
  it("returns 401 JSON when signed out and opens no stream", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    const before = presenceListenerCount();
    const res = await open();
    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(await res.json()).toEqual({ error: "Chưa đăng nhập" });
    expect(presenceListenerCount()).toBe(before);
    expect(getPresenceList).not.toHaveBeenCalled();
  });

  it("allows any signed-in role", async () => {
    await open();
    expect(requireRole).toHaveBeenCalledWith();
  });

  it("sends SSE headers, retry, then a snapshot for this viewer", async () => {
    const res = await open();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    expect(res.headers.get("cache-control")).toBe("no-cache, no-transform");
    expect(res.headers.get("x-accel-buffering")).toBe("no");
    expect(res.headers.get("connection")).toBe("keep-alive");

    const [retry, snapshot] = await readMessages(res, 2);
    expect(retry).toEqual({ retry: "3000" });
    expect(snapshot!.event).toBe("snapshot");
    expect(JSON.parse(snapshot!.data!)).toEqual({ type: "snapshot", cards: [card({ status: "BUSY" })] });
    expect(getPresenceList).toHaveBeenCalledWith("nv1");
  });

  it("sends an update built for this viewer after a bus publish", async () => {
    const res = await open();
    await readMessages(res, 2);
    publishPresenceChange({ userId: "boss", showStatus: true });
    const [update] = await readMessages(res, 1);
    expect(update!.event).toBe("update");
    expect(JSON.parse(update!.data!)).toEqual({ type: "update", card: card({ status: "DND" }) });
    expect(getPresenceCard).toHaveBeenCalledWith("boss");
    expect(cardFor).toHaveBeenCalledWith("nv1");
  });

  it("skips users who are not on the board", async () => {
    const res = await open();
    await readMessages(res, 2);
    publishPresenceChange({ userId: "nv2", showStatus: false });
    publishPresenceChange({ userId: "boss", showStatus: true });
    const [update] = await readMessages(res, 1);
    expect(JSON.parse(update!.data!).card.userId).toBe("boss");
    expect(getPresenceCard).toHaveBeenCalledTimes(1);
  });

  it("keeps updates in bus order even when card queries finish out of order", async () => {
    let releaseFirst!: () => void;
    getPresenceCard
      .mockImplementationOnce(
        () => new Promise((resolve) => (releaseFirst = () => resolve(card({ status: "BUSY", note: "first" })))),
      )
      .mockResolvedValueOnce(card({ status: "AVAILABLE", note: "second" }));
    const res = await open();
    await readMessages(res, 2);
    publishPresenceChange({ userId: "boss", showStatus: true });
    publishPresenceChange({ userId: "boss", showStatus: true });
    await flush();
    releaseFirst();
    const messages = await readMessages(res, 2);
    expect(messages.map((m) => JSON.parse(m.data!).card.note)).toEqual(["first", "second"]);
  });

  it("removes its bus listener and closes on client abort", async () => {
    const before = presenceListenerCount();
    const res = await open();
    await readMessages(res, 2);
    expect(presenceListenerCount()).toBe(before + 1);

    controllers[0]!.abort();
    expect(presenceListenerCount()).toBe(before);
    const reader = res.body!.getReader();
    expect((await reader.read()).done).toBe(true);

    publishPresenceChange({ userId: "boss", showStatus: true });
    await flush();
    expect(getPresenceCard).not.toHaveBeenCalled();
  });

  it("removes its bus listener when the stream is cancelled", async () => {
    const before = presenceListenerCount();
    const res = await open();
    await readMessages(res, 2);
    await res.body!.cancel();
    expect(presenceListenerCount()).toBe(before);
  });

  it("closes the stream (client reconnects) when the snapshot query fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getPresenceList.mockRejectedValue(new Error("db down"));
    const before = presenceListenerCount();
    const res = await open();
    const text = await res.text();
    expect(text).toBe("retry: 3000\n\n");
    expect(presenceListenerCount()).toBe(before);
    vi.restoreAllMocks();
  });
});
