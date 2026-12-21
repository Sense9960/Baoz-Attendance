import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Status } from "@prisma/client";
import { presenceUpdateSchema } from "@/lib/presence-contract";

// In-memory stand-in for the few Prisma calls lib/presence.ts makes.
type FakeUser = {
  id: string;
  name: string;
  title: string | null;
  showStatus: boolean;
  defaultStatus: Status;
  createdAt: Date;
};
type FakePresence = {
  userId: string;
  status: Status;
  note: string | null;
  until: Date | null;
  hidden: boolean;
  updatedAt: Date;
};

const store = vi.hoisted(() => ({
  users: [] as FakeUser[],
  presence: new Map<string, FakePresence>(),
  watches: [] as { watcherId: string; targetId: string }[],
  clock: new Date(0),
}));

type Select = {
  presence?: unknown;
  watchedBy?: { where: { watcherId: string } };
  _count?: unknown;
};

function shape(user: FakeUser, select: Select) {
  const p = store.presence.get(user.id);
  return {
    ...user,
    presence: p ? { status: p.status, note: p.note, until: p.until, hidden: p.hidden, updatedAt: p.updatedAt } : null,
    ...(select.watchedBy
      ? {
          watchedBy: store.watches
            .filter((w) => w.targetId === user.id && w.watcherId === select.watchedBy!.where.watcherId)
            .map((w) => ({ watcherId: w.watcherId })),
        }
      : {}),
    ...(select._count ? { _count: { watchedBy: store.watches.filter((w) => w.targetId === user.id).length } } : {}),
  };
}

const upsert = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: vi.fn(async ({ where, select }: { where: { id: string }; select: Select }) => {
        const u = store.users.find((x) => x.id === where.id);
        return u ? shape(u, select) : null;
      }),
      findMany: vi.fn(async ({ where, select }: { where: { showStatus: boolean }; select: Select }) =>
        store.users
          .filter((u) => u.showStatus === where.showStatus)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((u) => shape(u, select)),
      ),
    },
    presenceStatus: { upsert },
  },
}));

upsert.mockImplementation(
  async ({
    where,
    create,
    update,
  }: {
    where: { userId: string };
    create: Omit<FakePresence, "updatedAt">;
    update: Partial<FakePresence>;
  }) => {
    const prev = store.presence.get(where.userId);
    const row: FakePresence = prev
      ? { ...prev, ...update, updatedAt: store.clock }
      : { ...create, updatedAt: store.clock };
    store.presence.set(where.userId, row);
    const { userId: _userId, ...rest } = row;
    void _userId;
    return rest;
  },
);

import { onPresenceChange } from "./bus";
import { computeUntil, getMyPresence, getPresenceCard, getPresenceList, setPresence } from "./presence";

const T0 = new Date("2026-12-22T03:00:00.000Z");
const minutesAfter = (m: number) => new Date(T0.getTime() + m * 60_000);

const BOSS: FakeUser = {
  id: "boss",
  name: "Anh Minh",
  title: "Giám đốc",
  showStatus: true,
  defaultStatus: "AVAILABLE",
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
};
const STAFF: FakeUser = {
  id: "nv1",
  name: "Nhân viên 1",
  title: null,
  showStatus: false,
  defaultStatus: "AVAILABLE",
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
};

const parse = (body: unknown) => presenceUpdateSchema.parse(body);

beforeEach(() => {
  store.users = [{ ...BOSS }, { ...STAFF }];
  store.presence.clear();
  store.watches = [];
  store.clock = T0;
  upsert.mockClear();
});

describe("computeUntil", () => {
  it("turns minutes into now + minutes", () => {
    expect(computeUntil({ minutes: 15 }, T0)).toEqual(minutesAfter(15));
  });

  it("uses an explicit until (any offset) as a UTC instant", () => {
    expect(computeUntil({ until: "2026-12-22T11:00:00+07:00" }, T0)).toEqual(new Date("2026-12-22T04:00:00.000Z"));
  });

  it("returns null when neither is given", () => {
    expect(computeUntil({}, T0)).toBeNull();
  });

  it("rejects an until in the past with 400", () => {
    expect(() => computeUntil({ until: "2026-12-22T02:59:00Z" }, T0)).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });
});

describe("presenceUpdateSchema (minutes/until)", () => {
  it("rejects minutes and until together", () => {
    const r = presenceUpdateSchema.safeParse({ status: "BUSY", minutes: 15, until: "2026-12-22T04:00:00Z" });
    expect(r.success).toBe(false);
  });
});

describe("setPresence", () => {
  it("creates the row with until = now + minutes and returns previous/current", async () => {
    const change = await setPresence("boss", parse({ status: "BUSY", note: "Họp khách", minutes: 30 }), T0);
    expect(change.previous).toBeNull();
    expect(change.current).toMatchObject({ status: "BUSY", note: "Họp khách", until: minutesAfter(30), hidden: false });
  });

  it("overwrites the single row and reports the previous state", async () => {
    await setPresence("boss", parse({ status: "BUSY", minutes: 15 }), T0);
    const change = await setPresence("boss", parse({ status: "AVAILABLE" }), T0);
    expect(change.previous?.status).toBe("BUSY");
    expect(change.current).toMatchObject({ status: "AVAILABLE", note: null, until: null });
    expect(store.presence.size).toBe(1);
  });

  it("keeps hidden unchanged when omitted", async () => {
    await setPresence("boss", parse({ status: "BUSY", hidden: true }), T0);
    const change = await setPresence("boss", parse({ status: "DND", note: "x" }), T0);
    expect(change.current.hidden).toBe(true);
    const update = upsert.mock.calls[1]![0].update as Record<string, unknown>;
    expect(update).not.toHaveProperty("hidden");
  });

  it("clears the note when empty/whitespace", async () => {
    await setPresence("boss", parse({ status: "BUSY", note: "Họp" }), T0);
    const change = await setPresence("boss", parse({ status: "BUSY", note: "   " }), T0);
    expect(change.current.note).toBeNull();
  });

  it("throws 404 for an unknown user and writes nothing", async () => {
    await expect(setPresence("ghost", parse({ status: "BUSY" }), T0)).rejects.toMatchObject({ status: 404 });
    expect(upsert).not.toHaveBeenCalled();
  });
});

describe("expiry on read", () => {
  it("reverts to defaultStatus once until has passed (note/until cleared, hidden kept)", async () => {
    store.users[0]!.defaultStatus = "OFF";
    await setPresence("boss", parse({ status: "BUSY", note: "Họp", minutes: 15, hidden: true }), T0);
    upsert.mockClear();

    store.clock = minutesAfter(15);
    const me = await getMyPresence("boss", minutesAfter(15));
    expect(me).toMatchObject({ status: "OFF", note: null, until: null, hidden: true });
    expect(me.updatedAt).toBe(minutesAfter(15).toISOString());
    expect(upsert).toHaveBeenCalledTimes(1); // went through setPresence
  });

  it("does not touch a status whose until is still in the future", async () => {
    await setPresence("boss", parse({ status: "BUSY", minutes: 15 }), T0);
    upsert.mockClear();
    const [card] = await getPresenceList("nv1", minutesAfter(14));
    expect(card).toMatchObject({ status: "BUSY", until: minutesAfter(15).toISOString() });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("expires in getPresenceList too", async () => {
    await setPresence("boss", parse({ status: "DND", minutes: 15 }), T0);
    const [card] = await getPresenceList("nv1", minutesAfter(20));
    expect(card).toMatchObject({ status: "AVAILABLE", until: null });
  });
});

describe("getPresenceList", () => {
  it("lists only users with showStatus, with ISO UTC dates", async () => {
    await setPresence("boss", parse({ status: "BUSY", note: "Họp khách", minutes: 60 }), T0);
    const cards = await getPresenceList("nv1", T0);
    expect(cards).toEqual([
      {
        userId: "boss",
        name: "Anh Minh",
        title: "Giám đốc",
        status: "BUSY",
        note: "Họp khách",
        until: "2026-12-22T04:00:00.000Z",
        hidden: false,
        updatedAt: T0.toISOString(),
        watching: false,
      },
    ]);
  });

  it("defaults a user without a PresenceStatus row to defaultStatus, updatedAt = createdAt", async () => {
    const [card] = await getPresenceList("nv1", T0);
    expect(card).toMatchObject({
      status: "AVAILABLE",
      note: null,
      until: null,
      hidden: false,
      updatedAt: BOSS.createdAt.toISOString(),
    });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("masks status, note and until of a hidden card for a non-owner", async () => {
    await setPresence("boss", parse({ status: "BUSY", note: "Bí mật", minutes: 30, hidden: true }), T0);
    const [card] = await getPresenceList("nv1", T0);
    expect(card).toMatchObject({ hidden: true, status: null, note: null, until: null });
    expect(JSON.stringify(card)).not.toContain("Bí mật");
  });

  it("shows the full hidden card to its owner", async () => {
    await setPresence("boss", parse({ status: "BUSY", note: "Bí mật", minutes: 30, hidden: true }), T0);
    const [card] = await getPresenceList("boss", T0);
    expect(card).toMatchObject({ hidden: true, status: "BUSY", note: "Bí mật", until: minutesAfter(30).toISOString() });
  });

  it("sets watching only for the viewer who has a Watch", async () => {
    store.watches = [{ watcherId: "nv1", targetId: "boss" }];
    expect((await getPresenceList("nv1", T0))[0]!.watching).toBe(true);
    expect((await getPresenceList("nv2", T0))[0]!.watching).toBe(false);
  });
});

describe("getMyPresence", () => {
  it("returns the unfiltered own card with watcherCount", async () => {
    await setPresence("boss", parse({ status: "DND", note: "Đang tập trung", hidden: true }), T0);
    store.watches = [
      { watcherId: "nv1", targetId: "boss" },
      { watcherId: "nv2", targetId: "boss" },
      { watcherId: "nv1", targetId: "other" },
    ];
    const me = await getMyPresence("boss", T0);
    expect(me).toMatchObject({ userId: "boss", status: "DND", note: "Đang tập trung", hidden: true, watcherCount: 2 });
  });

  it("throws 404 for an unknown user", async () => {
    await expect(getMyPresence("ghost", T0)).rejects.toMatchObject({ status: 404 });
  });
});

describe("getPresenceCard", () => {
  it("masks a hidden card for an admin viewer", async () => {
    await setPresence("boss", parse({ status: "BUSY", note: "Bí mật", hidden: true }), T0);
    const card = await getPresenceCard("boss", "admin", T0);
    expect(card).toMatchObject({ status: null, note: null, hidden: true });
  });
});

describe("bus publishing (step 6)", () => {
  const unsubs: (() => void)[] = [];
  afterEach(() => {
    unsubs.splice(0).forEach((u) => u());
    vi.restoreAllMocks();
  });
  const listen = () => {
    const listener = vi.fn();
    unsubs.push(onPresenceChange(listener));
    return listener;
  };

  it("publishes only the userId and showStatus once per setPresence", async () => {
    const listener = listen();
    await setPresence("boss", parse({ status: "BUSY", note: "Bí mật", hidden: true }), T0);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ userId: "boss", showStatus: true });
    expect(JSON.stringify(listener.mock.calls)).not.toContain("Bí mật");
  });

  it("reports showStatus = false for a user who is not on the board", async () => {
    const listener = listen();
    await setPresence("nv1", parse({ status: "BUSY" }), T0);
    expect(listener).toHaveBeenCalledWith({ userId: "nv1", showStatus: false });
  });

  it("publishes when an expired status is reverted on read", async () => {
    await setPresence("boss", parse({ status: "BUSY", minutes: 15 }), T0);
    const listener = listen();
    await getPresenceList("nv1", minutesAfter(16));
    expect(listener).toHaveBeenCalledWith({ userId: "boss", showStatus: true });
  });

  it("does not publish when nothing was written", async () => {
    const listener = listen();
    await expect(setPresence("ghost", parse({ status: "BUSY" }), T0)).rejects.toMatchObject({ status: 404 });
    await getPresenceList("nv1", T0);
    expect(listener).not.toHaveBeenCalled();
  });

  it("still resolves when a bus listener throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    unsubs.push(
      onPresenceChange(() => {
        throw new Error("listener broke");
      }),
    );
    const change = await setPresence("boss", parse({ status: "DND" }), T0);
    expect(change.current.status).toBe("DND");
  });
});
