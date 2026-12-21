import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const saveSubscription = vi.hoisted(() => vi.fn());
const deleteSubscription = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/push", () => ({ saveSubscription, deleteSubscription }));

import { DELETE, POST } from "./route";

const req = (method: string, body: string) => new Request("http://localhost/api/push/subscribe", { method, body });
const SUB = {
  endpoint: "https://push.example/abc",
  expirationTime: null,
  keys: { p256dh: "p256", auth: "auth" },
};

beforeEach(() => {
  requireRole.mockReset();
  saveSubscription.mockReset();
  deleteSubscription.mockReset();
  requireRole.mockResolvedValue({ id: "nv1", role: "STAFF" });
});

describe("POST /api/push/subscribe", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await POST(req("POST", JSON.stringify(SUB)))).status).toBe(401);
    expect(saveSubscription).not.toHaveBeenCalled();
  });

  it("saves a valid subscription for the caller", async () => {
    const res = await POST(req("POST", JSON.stringify(SUB)));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(saveSubscription).toHaveBeenCalledWith("nv1", SUB);
  });

  it.each([
    ["malformed JSON", "{"],
    ["missing keys", JSON.stringify({ endpoint: SUB.endpoint })],
    ["endpoint not a URL", JSON.stringify({ ...SUB, endpoint: "nope" })],
    ["empty auth key", JSON.stringify({ ...SUB, keys: { p256dh: "p", auth: "" } })],
  ])("returns 400 for %s", async (_name, body) => {
    expect((await POST(req("POST", body))).status).toBe(400);
    expect(saveSubscription).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/push/subscribe", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await DELETE(req("DELETE", JSON.stringify({ endpoint: SUB.endpoint })))).status).toBe(401);
  });

  it("deletes the caller's subscription", async () => {
    const res = await DELETE(req("DELETE", JSON.stringify({ endpoint: SUB.endpoint })));
    expect(await res.json()).toEqual({ ok: true });
    expect(deleteSubscription).toHaveBeenCalledWith("nv1", SUB.endpoint);
  });

  it("returns 400 without a valid endpoint", async () => {
    expect((await DELETE(req("DELETE", JSON.stringify({})))).status).toBe(400);
    expect(deleteSubscription).not.toHaveBeenCalled();
  });
});
