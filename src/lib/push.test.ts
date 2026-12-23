import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type FakeSub = { id: string; userId: string; endpoint: string; p256dh: string; auth: string };

const store = vi.hoisted(() => ({ subs: [] as FakeSub[] }));
const sendNotification = vi.hoisted(() => vi.fn());
const setVapidDetails = vi.hoisted(() => vi.fn());

vi.mock("web-push", () => ({ sendNotification, setVapidDetails }));

const upsert = vi.hoisted(() => vi.fn());
const deleteMany = vi.hoisted(() => vi.fn());
const findMany = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({ db: { pushSubscription: { upsert, deleteMany, findMany } } }));

upsert.mockImplementation(
  async ({ where, create, update }: { where: { endpoint: string }; create: Omit<FakeSub, "id">; update: Partial<FakeSub> }) => {
    const prev = store.subs.find((s) => s.endpoint === where.endpoint);
    if (prev) Object.assign(prev, update);
    else store.subs.push({ id: `s${store.subs.length + 1}`, ...create });
  },
);
deleteMany.mockImplementation(async ({ where }: { where: Partial<FakeSub> }) => {
  const before = store.subs.length;
  store.subs = store.subs.filter(
    (s) => !Object.entries(where).every(([k, v]) => s[k as keyof FakeSub] === v),
  );
  return { count: before - store.subs.length };
});
findMany.mockImplementation(async ({ where }: { where: { userId: { in: string[] } } }) =>
  store.subs.filter((s) => where.userId.in.includes(s.userId)).map((s) => ({ ...s })),
);

import {
  deleteSubscription,
  getVapidPublicKey,
  isPushConfigured,
  PUSH_TTL_SECONDS,
  resetPushConfigForTests,
  saveSubscription,
  sendPushToUsers,
} from "./push";

const PAYLOAD = { title: "Anh Minh đang rảnh", body: "Bấm để xem trạng thái", url: "/", tag: "available:boss" };
const sub = (id: string, userId: string): FakeSub => ({
  id,
  userId,
  endpoint: `https://push.example/${id}`,
  p256dh: `p-${id}`,
  auth: `a-${id}`,
});
const webPushError = (statusCode: number) => Object.assign(new Error(`status ${statusCode}`), { statusCode });

function configure() {
  vi.stubEnv("VAPID_PUBLIC_KEY", "PUBLIC");
  vi.stubEnv("VAPID_PRIVATE_KEY", "PRIVATE");
  vi.stubEnv("VAPID_SUBJECT", "mailto:it@congty.vn");
}

let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  store.subs = [];
  sendNotification.mockReset();
  sendNotification.mockResolvedValue({ statusCode: 201 });
  setVapidDetails.mockReset();
  upsert.mockClear();
  deleteMany.mockClear();
  findMany.mockClear();
  resetPushConfigForTests();
  vi.stubEnv("VAPID_PUBLIC_KEY", "");
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
  vi.stubEnv("VAPID_SUBJECT", "");
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  error = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("VAPID config", () => {
  it("is disabled without keys: null public key, one warning, no throw", () => {
    expect(isPushConfigured()).toBe(false);
    expect(getVapidPublicKey()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(setVapidDetails).not.toHaveBeenCalled();
  });

  it("returns the public key when all three env vars are set", () => {
    configure();
    expect(getVapidPublicKey()).toBe("PUBLIC");
    expect(isPushConfigured()).toBe(true);
    expect(setVapidDetails).toHaveBeenCalledWith("mailto:it@congty.vn", "PUBLIC", "PRIVATE");
    expect(warn).not.toHaveBeenCalled();
  });

  it("is disabled (not throwing) when web-push rejects the keys", () => {
    configure();
    setVapidDetails.mockImplementation(() => {
      throw new Error("Vapid public key should be 65 bytes long");
    });
    expect(getVapidPublicKey()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("PRIVATE");
  });
});

describe("saveSubscription / deleteSubscription", () => {
  const input = (endpoint: string, p256dh = "p", auth = "a") => ({ endpoint, keys: { p256dh, auth } });

  it("upserts by endpoint", async () => {
    await saveSubscription("nv1", input("https://push.example/x"));
    await saveSubscription("nv1", input("https://push.example/x", "p2", "a2"));
    expect(store.subs).toEqual([
      { id: "s1", userId: "nv1", endpoint: "https://push.example/x", p256dh: "p2", auth: "a2" },
    ]);
  });

  it("moves an endpoint re-registered by another user to that user", async () => {
    await saveSubscription("nv1", input("https://push.example/x"));
    await saveSubscription("nv2", input("https://push.example/x"));
    expect(store.subs).toHaveLength(1);
    expect(store.subs[0]!.userId).toBe("nv2");
  });

  it("deletes only the caller's own subscription", async () => {
    store.subs = [sub("s1", "nv1")];
    await deleteSubscription("nv2", "https://push.example/s1");
    expect(store.subs).toHaveLength(1);
    await deleteSubscription("nv1", "https://push.example/s1");
    expect(store.subs).toHaveLength(0);
    await expect(deleteSubscription("nv1", "https://push.example/s1")).resolves.toBeUndefined();
  });
});

describe("sendPushToUsers", () => {
  it("is a no-op without VAPID keys", async () => {
    store.subs = [sub("s1", "nv1")];
    expect(await sendPushToUsers(["nv1"], PAYLOAD)).toEqual({ sent: 0, removed: 0, failed: 0 });
    expect(sendNotification).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it("sends the JSON payload to every subscription of the given users, TTL + high urgency", async () => {
    configure();
    store.subs = [sub("s1", "nv1"), sub("s2", "nv1"), sub("s3", "nv2"), sub("s4", "other")];
    expect(await sendPushToUsers(["nv1", "nv2"], PAYLOAD)).toEqual({ sent: 3, removed: 0, failed: 0 });
    expect(sendNotification).toHaveBeenCalledTimes(3);
    expect(sendNotification).toHaveBeenCalledWith(
      { endpoint: "https://push.example/s1", keys: { p256dh: "p-s1", auth: "a-s1" } },
      JSON.stringify(PAYLOAD),
      expect.objectContaining({ TTL: PUSH_TTL_SECONDS, urgency: "high" }),
    );
  });

  it.each([404, 410])("deletes a subscription the push service answers %i for", async (code) => {
    configure();
    store.subs = [sub("s1", "nv1"), sub("s2", "nv1")];
    sendNotification.mockImplementation(async (s: { endpoint: string }) => {
      if (s.endpoint.endsWith("s1")) throw webPushError(code);
      return { statusCode: 201 };
    });
    expect(await sendPushToUsers(["nv1"], PAYLOAD)).toEqual({ sent: 1, removed: 1, failed: 0 });
    expect(store.subs.map((s) => s.id)).toEqual(["s2"]);
  });

  it("keeps the subscription on other errors and logs only the status code", async () => {
    configure();
    store.subs = [sub("s1", "nv1")];
    sendNotification.mockRejectedValue(webPushError(500));
    expect(await sendPushToUsers(["nv1"], PAYLOAD)).toEqual({ sent: 0, removed: 0, failed: 1 });
    expect(store.subs).toHaveLength(1);
    const logged = JSON.stringify(error.mock.calls);
    expect(logged).toContain("500");
    expect(logged).not.toContain("push.example");
    expect(logged).not.toContain("Anh Minh");
  });

  it("keeps the subscription on a network error without a status code", async () => {
    configure();
    store.subs = [sub("s1", "nv1")];
    sendNotification.mockRejectedValue(new Error("ECONNRESET"));
    expect(await sendPushToUsers(["nv1"], PAYLOAD)).toEqual({ sent: 0, removed: 0, failed: 1 });
    expect(store.subs).toHaveLength(1);
  });

  it("does nothing for an empty user list", async () => {
    configure();
    expect(await sendPushToUsers([], PAYLOAD)).toEqual({ sent: 0, removed: 0, failed: 0 });
    expect(findMany).not.toHaveBeenCalled();
  });
});
