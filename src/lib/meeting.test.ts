import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = { id: string; requesterId: string; targetId: string; reason: string | null; reply: string | null; outcome: string | null; resolvedAt: Date | null; createdAt: Date };
type User = { name: string; title: string | null; showStatus: boolean; role: string };
type Where = {
  id?: string;
  requesterId?: string;
  targetId?: string;
  outcome?: null | { not: null };
  resolvedAt?: { lte: Date };
  OR?: { outcome?: null; resolvedAt?: { gt: Date }; createdAt?: Date | { lt: Date }; id?: { lt: string }; requesterId?: string; targetId?: string }[];
};

const store = vi.hoisted(() => ({
  users: new Map<string, User>(),
  rows: [] as Row[],
  seq: 0,
  clock: 0,
}));
const sendPushToUsers = vi.hoisted(() => vi.fn());
const getPresenceCard = vi.hoisted(() => vi.fn());

function matches(row: Row, where: Where): boolean {
  if (where.id !== undefined && row.id !== where.id) return false;
  if (where.requesterId !== undefined && row.requesterId !== where.requesterId) return false;
  if (where.targetId !== undefined && row.targetId !== where.targetId) return false;
  if (where.outcome === null && row.outcome !== null) return false;
  if (where.outcome && row.outcome === null) return false;
  if (where.resolvedAt && (row.resolvedAt === null || row.resolvedAt > where.resolvedAt.lte)) return false;
  if (where.OR) {
    return where.OR.some((c) => {
      if (c.outcome === null) return row.outcome === null;
      if (c.resolvedAt) return row.resolvedAt !== null && row.resolvedAt > c.resolvedAt.gt;
      if (!c.createdAt) return c.requesterId === row.requesterId || c.targetId === row.targetId;
      if (c.createdAt instanceof Date) {
        return row.createdAt.getTime() === c.createdAt.getTime() && (!c.id || row.id < c.id.lt);
      }
      return row.createdAt < c.createdAt.lt;
    });
  }
  return true;
}

function sorted(rows: Row[]): Row[] {
  return [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
}

function withRequester(row: Row) {
  const u = store.users.get(row.requesterId)!;
  return { ...row, requester: { name: u.name, title: u.title } };
}

vi.mock("@/lib/push", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/push")>()),
  sendPushToUsers,
}));
vi.mock("@/lib/presence", () => ({ getPresenceCard }));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => store.users.get(where.id) ?? null),
    },
    meetingRequest: {
      upsert: vi.fn(
        async (args: {
          where: { requesterId_targetId: { requesterId: string; targetId: string } };
          create: { requesterId: string; targetId: string; reason: string | null };
          update: { reason: string | null };
        }) => {
          const key = args.where.requesterId_targetId;
          const held = store.rows.find((r) => r.requesterId === key.requesterId && r.targetId === key.targetId);
          if (held) {
            held.reason = args.update.reason;
            return { ...held };
          }
          const row: Row = {
            id: `r${String(++store.seq).padStart(3, "0")}`,
            ...args.create,
            reply: null,
            outcome: null,
            resolvedAt: null,
            createdAt: new Date(Date.UTC(2026, 11, 22, 3, 0, store.clock)),
          };
          store.rows.push(row);
          return { ...row };
        },
      ),
      count: vi.fn(async ({ where }: { where: Where }) => store.rows.filter((r) => matches(r, where)).length),
      findMany: vi.fn(async ({ where }: { where: Where }) =>
        sorted(store.rows.filter((r) => matches(r, where))).map(withRequester),
      ),
      findFirst: vi.fn(async ({ where }: { where: Where }) => store.rows.find((r) => matches(r, where)) ?? null),
      updateMany: vi.fn(async ({ where, data }: { where: Where; data: Partial<Row> }) => {
        const held = store.rows.filter((r) => matches(r, where));
        for (const row of held) Object.assign(row, data);
        return { count: held.length };
      }),
      deleteMany: vi.fn(async ({ where }: { where: Where }) => {
        const before = store.rows.length;
        store.rows = store.rows.filter((r) => !matches(r, where));
        return { count: before - store.rows.length };
      }),
    },
  },
}));

import { type MeetingChangeListener, onMeetingChange } from "./bus";
import {
  cancelMeeting,
  clearMeetingsOf,
  dismissMeeting,
  getMeetingQueue,
  inviteMeeting,
  listMyMeetings,
  purgeResolvedMeetings,
  replyMeeting,
  requestMeeting,
} from "./meeting";

let unsub: () => void = () => {};
let published: ReturnType<typeof vi.fn<MeetingChangeListener>>;

// The "one push per 5 minutes" throttle lives in the module: give each test its own window.
let testNow = Date.now();

beforeEach(() => {
  testNow += 60 * 60_000;
  vi.spyOn(Date, "now").mockImplementation(() => testNow);
  store.users = new Map<string, User>([
    ["boss", { name: "Anh Minh", title: "Giám đốc", showStatus: true, role: "BOSS" }],
    ["boss2", { name: "Chị Lan", title: null, showStatus: true, role: "ADMIN" }],
    ["off", { name: "Ẩn", title: null, showStatus: false, role: "BOSS" }],
    ["staffOnBoard", { name: "NV bảng", title: null, showStatus: true, role: "STAFF" }],
    ["nv1", { name: "Nhân viên 1", title: "Kế toán", showStatus: false, role: "STAFF" }],
    ["nv2", { name: "Nhân viên 2", title: null, showStatus: false, role: "STAFF" }],
    ["nv3", { name: "Nhân viên 3", title: null, showStatus: false, role: "STAFF" }],
  ]);
  store.rows = [];
  store.seq = 0;
  store.clock = 0;
  sendPushToUsers.mockReset();
  sendPushToUsers.mockResolvedValue({ sent: 1, removed: 0, failed: 0 });
  getPresenceCard.mockReset();
  getPresenceCard.mockResolvedValue({ status: "AVAILABLE" });
  published = vi.fn<MeetingChangeListener>();
  unsub = onMeetingChange(published);
});

afterEach(() => {
  unsub();
  vi.restoreAllMocks();
});

async function ask(requesterId: string, targetId = "boss", reason: string | null = null) {
  store.clock++;
  return requestMeeting(requesterId, targetId, { reason });
}

describe("requestMeeting", () => {
  it("creates a request at position 1 and announces it to target + requester", async () => {
    const res = await ask("nv1", "boss", "Ký hợp đồng");
    expect(res).toEqual({
      targetId: "boss",
      position: 1,
      reason: "Ký hợp đồng",
      reply: null,
      outcome: null,
      createdAt: "2026-12-22T03:00:01.000Z",
    });
    expect(published).toHaveBeenCalledWith({ targetId: "boss", userIds: ["boss", "nv1"] });
  });

  it("returns 400 for yourself and 404 for unknown / off-board / non-editor targets", async () => {
    await expect(ask("boss", "boss")).rejects.toMatchObject({ status: 400 });
    await expect(ask("nv1", "ghost")).rejects.toMatchObject({ status: 404 });
    await expect(ask("nv1", "off")).rejects.toMatchObject({ status: 404 });
    await expect(ask("nv1", "staffOnBoard")).rejects.toMatchObject({ status: 404 });
    expect(store.rows).toHaveLength(0);
    expect(published).not.toHaveBeenCalled();
  });

  it("asking again only updates the reason and keeps the place", async () => {
    await ask("nv1", "boss", "A");
    await ask("nv2");
    const again = await ask("nv1", "boss", "B");
    expect(again).toMatchObject({ position: 1, reason: "B", createdAt: "2026-12-22T03:00:01.000Z" });
    expect(store.rows).toHaveLength(2);
    const cleared = await ask("nv1", "boss", null);
    expect(cleared.reason).toBeNull();
    expect(published).toHaveBeenLastCalledWith({ targetId: "boss", userIds: ["boss", "nv1", "nv2"] });
  });

  it("gives later requesters a later position", async () => {
    await ask("nv1");
    await ask("nv2");
    expect((await ask("nv3")).position).toBe(3);
  });
});

describe("listMyMeetings", () => {
  it("lists only the caller's requests with 1-based positions per queue", async () => {
    await ask("nv2", "boss");
    await ask("nv1", "boss");
    await ask("nv1", "boss2");
    const res = await listMyMeetings("nv1");
    expect(res.requests.map((r) => [r.targetId, r.position])).toEqual([
      ["boss", 2],
      ["boss2", 1],
    ]);
    expect(await listMyMeetings("nv3")).toEqual({ requests: [] });
  });

  it("breaks createdAt ties by id", async () => {
    await ask("nv1");
    store.clock--; // same createdAt as nv1
    await ask("nv2");
    expect((await listMyMeetings("nv2")).requests[0]!.position).toBe(2);
    expect((await listMyMeetings("nv1")).requests[0]!.position).toBe(1);
  });
});

describe("getMeetingQueue", () => {
  it("returns the target's queue oldest first with requester name/title", async () => {
    await ask("nv1", "boss", "Xin nghỉ phép");
    await ask("nv2", "boss");
    await ask("nv3", "boss2");
    const queue = await getMeetingQueue("boss");
    expect(queue.items).toEqual([
      {
        id: "r001",
        requesterId: "nv1",
        requesterName: "Nhân viên 1",
        requesterTitle: "Kế toán",
        reason: "Xin nghỉ phép",
        reply: null,
        createdAt: "2026-12-22T03:00:01.000Z",
      },
      expect.objectContaining({ id: "r002", requesterId: "nv2", requesterTitle: null, reason: null }),
    ]);
  });
});

describe("cancelMeeting", () => {
  it("removes the request and announces to target, remaining and the canceller", async () => {
    await ask("nv1");
    await ask("nv2");
    published.mockClear();
    expect(await cancelMeeting("nv1", "boss")).toEqual({ targetId: "boss", requested: false });
    expect(store.rows.map((r) => r.requesterId)).toEqual(["nv2"]);
    expect(published).toHaveBeenCalledWith({ targetId: "boss", userIds: ["boss", "nv2", "nv1"] });
    expect((await listMyMeetings("nv2")).requests[0]!.position).toBe(1);
  });

  it("is idempotent and announces nothing when there was no request", async () => {
    expect(await cancelMeeting("nv1", "boss")).toEqual({ targetId: "boss", requested: false });
    expect(await cancelMeeting("nv1", "ghost")).toEqual({ targetId: "ghost", requested: false });
    expect(published).not.toHaveBeenCalled();
  });
});

describe("inviteMeeting", () => {
  it("pushes exactly once to the requester, removes the request and returns the new queue", async () => {
    const first = await ask("nv1", "boss", "Bí mật");
    await ask("nv2");
    published.mockClear();
    sendPushToUsers.mockClear();
    const { items } = await getMeetingQueue("boss");
    const queue = await inviteMeeting("boss", items[0]!.id);

    expect(sendPushToUsers).toHaveBeenCalledTimes(1);
    expect(sendPushToUsers).toHaveBeenCalledWith(["nv1"], {
      title: "Anh Minh mời bạn vào",
      body: "Đến lượt bạn gặp Anh Minh",
      url: "/",
      tag: "meeting-answer:boss",
    });
    expect(JSON.stringify(sendPushToUsers.mock.calls)).not.toContain("Bí mật");
    expect(queue.items.map((i) => i.requesterId)).toEqual(["nv2"]);
    expect((await listMyMeetings("nv1")).requests).toEqual([
      expect.objectContaining({ targetId: "boss", outcome: "invited", position: 0 }),
    ]);
    expect((await listMyMeetings("nv2")).requests[0]!.position).toBe(1); // moved up
    expect(published).toHaveBeenCalledWith({ targetId: "boss", userIds: ["boss", "nv2", "nv1"] });
    expect(first.position).toBe(1);
  });

  it("returns 404 (and never pushes) for a request in someone else's queue or already gone", async () => {
    await ask("nv1", "boss2");
    sendPushToUsers.mockClear();
    const { items } = await getMeetingQueue("boss2");
    await expect(inviteMeeting("boss", items[0]!.id)).rejects.toMatchObject({ status: 404 });
    await expect(inviteMeeting("boss", "nope")).rejects.toMatchObject({ status: 404 });
    expect(store.rows).toHaveLength(1);

    await inviteMeeting("boss2", items[0]!.id);
    await expect(inviteMeeting("boss2", items[0]!.id)).rejects.toMatchObject({ status: 404 });
    expect(sendPushToUsers).toHaveBeenCalledTimes(1);
  });

  it("still succeeds when the push fails", async () => {
    sendPushToUsers.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await ask("nv1");
    const { items } = await getMeetingQueue("boss");
    expect(await inviteMeeting("boss", items[0]!.id)).toEqual({ items: [] });
  });
});

describe("dismissMeeting", () => {
  it("removes the request without a push and announces it", async () => {
    await ask("nv1");
    published.mockClear();
    sendPushToUsers.mockClear();
    const { items } = await getMeetingQueue("boss");
    expect(await dismissMeeting("boss", items[0]!.id)).toEqual({ items: [] });
    expect(sendPushToUsers).not.toHaveBeenCalled();
    expect(published).toHaveBeenCalledWith({ targetId: "boss", userIds: ["boss", "nv1"] });
  });

  it("returns 404 for a request not in the caller's queue", async () => {
    await ask("nv1", "boss2");
    const { items } = await getMeetingQueue("boss2");
    await expect(dismissMeeting("boss", items[0]!.id)).rejects.toMatchObject({ status: 404 });
    expect(store.rows).toHaveLength(1);
    expect(published).toHaveBeenCalledTimes(1); // only the request itself
  });
});

describe("push to the target on a new request", () => {
  it("sends the requester's name once, never the reason, and not when the reason is edited", async () => {
    await ask("nv1", "boss", "Bí mật");
    await ask("nv1", "boss", "Bí mật hơn");
    expect(sendPushToUsers).toHaveBeenCalledTimes(1);
    expect(sendPushToUsers).toHaveBeenCalledWith(["boss"], {
      title: "Nhân viên 1 xin gặp",
      body: "Bấm để xem hàng chờ",
      url: "/",
      tag: "meeting-request:nv1",
    });
  });

  it("tags each requester separately, so one notification does not replace another", async () => {
    await ask("nv1", "boss", "Bí mật");
    await ask("nv2", "boss");
    const tags = sendPushToUsers.mock.calls.map(([, payload]) => payload.tag);
    expect(tags).toEqual(["meeting-request:nv1", "meeting-request:nv2"]);
  });

  it("stays silent on Không làm phiền, even while the status is hidden", async () => {
    getPresenceCard.mockResolvedValue({ status: "DND", hidden: true });
    expect((await ask("nv1")).position).toBe(1);
    expect(getPresenceCard).toHaveBeenCalledWith("boss", "boss"); // the unmasked view
    expect(sendPushToUsers).not.toHaveBeenCalled();
  });

  it("does not ring again when someone cancels and asks again within 5 minutes", async () => {
    await ask("nv1");
    await cancelMeeting("nv1", "boss");
    await ask("nv1");
    expect(sendPushToUsers).toHaveBeenCalledTimes(1);
    await cancelMeeting("nv1", "boss");
    testNow += 5 * 60_000;
    await ask("nv1");
    expect(sendPushToUsers).toHaveBeenCalledTimes(2);
  });

  it("still queues the request when the push fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    sendPushToUsers.mockRejectedValue(new Error("db down"));
    expect((await ask("nv1")).position).toBe(1);
  });
});

describe("replyMeeting", () => {
  it("keeps the place, shows the reply to the requester and pushes it", async () => {
    await ask("nv1", "boss", "Bí mật");
    await ask("nv2");
    published.mockClear();
    sendPushToUsers.mockClear();
    const queue = await replyMeeting("boss", "r001", "10 phút nữa");
    expect(queue.items.map((i) => [i.requesterId, i.reply])).toEqual([
      ["nv1", "10 phút nữa"],
      ["nv2", null],
    ]);
    expect((await listMyMeetings("nv1")).requests[0]).toMatchObject({ position: 1, reply: "10 phút nữa" });
    expect(sendPushToUsers.mock.calls).toEqual([
      [["nv1"], { title: "Anh Minh đã trả lời yêu cầu gặp", body: "10 phút nữa", url: "/", tag: "meeting-answer:boss" }],
    ]);
    expect(published).toHaveBeenCalledWith({ targetId: "boss", userIds: ["boss", "nv1", "nv2"] });
  });

  it("returns 404 for a request in someone else's queue", async () => {
    await ask("nv1", "boss2");
    await expect(replyMeeting("boss", "r001", "Chiều nay")).rejects.toMatchObject({ status: 404 });
    expect(store.rows[0]!.reply).toBeNull();
  });
});

describe("clearMeetingsOf", () => {
  it("removes the chosen sides and tells everyone affected", async () => {
    await ask("nv1", "boss");
    await ask("nv1", "boss2");
    await ask("nv2", "boss");
    published.mockClear();
    await clearMeetingsOf("nv1", { asRequester: true, asTarget: false });
    expect(store.rows.map((r) => r.requesterId)).toEqual(["nv2"]);
    expect(published).toHaveBeenCalledWith({ targetId: "boss", userIds: ["boss", "nv2", "nv1"] });
    expect(published).toHaveBeenCalledWith({ targetId: "boss2", userIds: ["boss2", "nv1"] });
    await clearMeetingsOf("boss", { asRequester: false, asTarget: true });
    expect(store.rows).toHaveLength(0);
  });
});

describe("outcome shown to the requester", () => {
  const resolvedBy = async (act: typeof inviteMeeting, requester = "nv1") => {
    const { items } = await getMeetingQueue("boss");
    await act("boss", items.find((i) => i.requesterId === requester)!.id);
  };
  const outcomes = async (now?: Date) => (await listMyMeetings("nv1", now)).requests.map((r) => r.outcome);

  it("tells dismissed from invited, without a push for dismissed", async () => {
    await ask("nv1");
    sendPushToUsers.mockClear();
    await resolvedBy(dismissMeeting);
    expect(await outcomes()).toEqual(["dismissed"]);
    expect(sendPushToUsers).not.toHaveBeenCalled();
  });

  it("two invites at once push only once", async () => {
    await ask("nv1");
    sendPushToUsers.mockClear();
    const results = await Promise.allSettled([inviteMeeting("boss", "r001"), inviteMeeting("boss", "r001")]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(sendPushToUsers).toHaveBeenCalledTimes(1);
  });

  it("a resolved request cannot be answered, invited or dismissed again", async () => {
    await ask("nv1");
    await resolvedBy(dismissMeeting);
    await expect(replyMeeting("boss", "r001", "Chiều nay")).rejects.toMatchObject({ status: 404 });
    await expect(inviteMeeting("boss", "r001")).rejects.toMatchObject({ status: 404 });
    await expect(dismissMeeting("boss", "r001")).rejects.toMatchObject({ status: 404 });
    expect(await outcomes()).toEqual(["dismissed"]);
  });

  it("acknowledging removes it and only tells the requester", async () => {
    await ask("nv1");
    await ask("nv2");
    await resolvedBy(inviteMeeting);
    published.mockClear();
    expect(await cancelMeeting("nv1", "boss")).toEqual({ targetId: "boss", requested: false });
    expect(await outcomes()).toEqual([]);
    expect(published.mock.calls).toEqual([[{ targetId: "boss", userIds: ["nv1"] }]]);
  });

  it("asking again starts a new request at the end and notifies the target again", async () => {
    await ask("nv1", "boss", "A");
    await ask("nv2");
    await replyMeeting("boss", "r001", "10 phút nữa");
    await resolvedBy(dismissMeeting);
    sendPushToUsers.mockClear();
    expect(await ask("nv1", "boss", "B")).toEqual({
      targetId: "boss",
      position: 2,
      reason: "B",
      reply: null,
      outcome: null,
      createdAt: "2026-12-22T03:00:03.000Z",
    });
    expect(sendPushToUsers).toHaveBeenCalledTimes(1);
    expect((await getMeetingQueue("boss")).items.map((i) => i.requesterId)).toEqual(["nv2", "nv1"]);
  });

  it("disappears after 2 hours, first when reading, then for good", async () => {
    await ask("nv1");
    await ask("nv2");
    await resolvedBy(inviteMeeting);
    const at = store.rows[0]!.resolvedAt!.getTime();
    const before = new Date(at + 2 * 60 * 60_000 - 1);
    const after = new Date(at + 2 * 60 * 60_000);
    expect(await outcomes(before)).toEqual(["invited"]);
    expect(await purgeResolvedMeetings(before)).toBe(0);
    expect(await outcomes(after)).toEqual([]);
    expect(await purgeResolvedMeetings(after)).toBe(1);
    expect(store.rows.map((r) => r.requesterId)).toEqual(["nv2"]); // waiting ones never expire
  });
});
