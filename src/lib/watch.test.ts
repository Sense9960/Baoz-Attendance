import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const store = vi.hoisted(() => ({
  users: new Map<string, { showStatus: boolean }>(),
  watches: [] as { watcherId: string; targetId: string }[],
}));
const getPresenceCard = vi.hoisted(() => vi.fn());

vi.mock("@/lib/presence", () => ({ getPresenceCard }));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => store.users.get(where.id) ?? null),
    },
    watch: {
      findMany: vi.fn(async ({ where }: { where: { watcherId: string } }) =>
        store.watches.filter((w) => w.watcherId === where.watcherId).map((w) => ({ targetId: w.targetId })),
      ),
      upsert: vi.fn(
        async ({ where }: { where: { watcherId_targetId: { watcherId: string; targetId: string } } }) => {
          const key = where.watcherId_targetId;
          if (!store.watches.some((w) => w.watcherId === key.watcherId && w.targetId === key.targetId)) {
            store.watches.push({ ...key });
          }
        },
      ),
      deleteMany: vi.fn(async ({ where }: { where: { watcherId: string; targetId: string } }) => {
        const before = store.watches.length;
        store.watches = store.watches.filter((w) => !(w.watcherId === where.watcherId && w.targetId === where.targetId));
        return { count: before - store.watches.length };
      }),
    },
  },
}));

import { db } from "./db";
import { onPresenceChange, type PresenceChangeListener } from "./bus";
import { addWatch, listWatches, removeWatch } from "./watch";

const card = (status: string | null, hidden = false) => ({ userId: "boss", status, hidden });

let unsub: () => void = () => {};
let published: ReturnType<typeof vi.fn<PresenceChangeListener>>;

beforeEach(() => {
  store.users = new Map([
    ["boss", { showStatus: true }],
    ["nv1", { showStatus: false }],
  ]);
  store.watches = [];
  getPresenceCard.mockReset();
  getPresenceCard.mockResolvedValue(card("BUSY"));
  published = vi.fn<PresenceChangeListener>();
  unsub = onPresenceChange(published);
});

afterEach(() => unsub());

describe("addWatch", () => {
  it("registers a watch on a busy target and refreshes its card", async () => {
    expect(await addWatch("nv1", "boss")).toEqual({ targetId: "boss", watching: true });
    expect(store.watches).toEqual([{ watcherId: "nv1", targetId: "boss" }]);
    expect(published).toHaveBeenCalledWith({ userId: "boss", showStatus: true });
    expect(getPresenceCard).toHaveBeenCalledWith("boss", "nv1", expect.any(Date));
  });

  it("is idempotent", async () => {
    await addWatch("nv1", "boss");
    await addWatch("nv1", "boss");
    expect(store.watches).toHaveLength(1);
  });

  it("never sends an empty upsert update, which Prisma turns into read-then-insert", async () => {
    await addWatch("nv1", "boss");
    const { update } = vi.mocked(db.watch.upsert).mock.lastCall![0];
    expect(Object.keys(update)).not.toEqual([]);
  });

  it("returns 400 for watching yourself", async () => {
    await expect(addWatch("boss", "boss")).rejects.toMatchObject({ status: 400 });
    expect(store.watches).toHaveLength(0);
  });

  it("returns 404 for an unknown target or one not on the board", async () => {
    await expect(addWatch("boss", "ghost")).rejects.toMatchObject({ status: 404 });
    await expect(addWatch("boss", "nv1")).rejects.toMatchObject({ status: 404 });
    expect(store.watches).toHaveLength(0);
  });

  it("returns 409 when the target is visibly AVAILABLE", async () => {
    getPresenceCard.mockResolvedValue(card("AVAILABLE"));
    await expect(addWatch("nv1", "boss")).rejects.toMatchObject({ status: 409 });
    expect(store.watches).toHaveLength(0);
    expect(published).not.toHaveBeenCalled();
  });

  it("allows watching a hidden target (status masked)", async () => {
    getPresenceCard.mockResolvedValue(card(null, true));
    expect(await addWatch("nv1", "boss")).toEqual({ targetId: "boss", watching: true });
  });

  it("propagates a 404 from the card lookup", async () => {
    getPresenceCard.mockRejectedValue(new HttpError(404, "x"));
    await expect(addWatch("nv1", "boss")).rejects.toMatchObject({ status: 404 });
  });
});

describe("removeWatch", () => {
  it("removes the watch and refreshes the card", async () => {
    store.watches = [{ watcherId: "nv1", targetId: "boss" }];
    expect(await removeWatch("nv1", "boss")).toEqual({ targetId: "boss", watching: false });
    expect(store.watches).toHaveLength(0);
    expect(published).toHaveBeenCalledWith({ userId: "boss", showStatus: true });
  });

  it("is idempotent and publishes nothing when there was no watch", async () => {
    expect(await removeWatch("nv1", "boss")).toEqual({ targetId: "boss", watching: false });
    expect(await removeWatch("nv1", "ghost")).toEqual({ targetId: "ghost", watching: false });
    expect(published).not.toHaveBeenCalled();
  });

  it("only removes the caller's own watch", async () => {
    store.watches = [{ watcherId: "nv2", targetId: "boss" }];
    await removeWatch("nv1", "boss");
    expect(store.watches).toHaveLength(1);
  });
});

describe("listWatches", () => {
  it("lists only the caller's targets", async () => {
    store.watches = [
      { watcherId: "nv1", targetId: "boss" },
      { watcherId: "nv2", targetId: "boss" },
      { watcherId: "nv1", targetId: "boss2" },
    ];
    expect(await listWatches("nv1")).toEqual({ targetIds: ["boss", "boss2"] });
    expect(await listWatches("nobody")).toEqual({ targetIds: [] });
  });
});
