import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const requestMeeting = vi.hoisted(() => vi.fn());
const cancelMeeting = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/meeting", () => ({ requestMeeting, cancelMeeting }));

import { DELETE, POST } from "./route";

const ctx = (targetId: string) => ({ params: Promise.resolve({ targetId }) });
const req = (method: string, body?: string) => new Request("http://localhost/api/meeting/boss", { method, body });

beforeEach(() => {
  requireRole.mockReset();
  requestMeeting.mockReset();
  cancelMeeting.mockReset();
  requireRole.mockResolvedValue({ id: "nv1", role: "STAFF" });
});

describe("POST /api/meeting/[targetId]", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await POST(req("POST"), ctx("boss"))).status).toBe(401);
    expect(requestMeeting).not.toHaveBeenCalled();
  });

  it("accepts an empty body as no reason", async () => {
    const result = { targetId: "boss", position: 1, reason: null, createdAt: "2026-12-22T03:00:00.000Z" };
    requestMeeting.mockResolvedValue(result);
    const res = await POST(req("POST"), ctx("boss"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(result);
    expect(requestMeeting).toHaveBeenCalledWith("nv1", "boss", {});
  });

  it("trims the reason and turns blank into null", async () => {
    requestMeeting.mockResolvedValue({});
    await POST(req("POST", JSON.stringify({ reason: "  Ký giấy  " })), ctx("boss"));
    expect(requestMeeting).toHaveBeenLastCalledWith("nv1", "boss", { reason: "Ký giấy" });
    await POST(req("POST", JSON.stringify({ reason: "   " })), ctx("boss"));
    expect(requestMeeting).toHaveBeenLastCalledWith("nv1", "boss", { reason: null });
  });

  it.each([
    ["malformed JSON", "{oops"],
    ["a reason over 120 chars", JSON.stringify({ reason: "x".repeat(121) })],
    ["a non-string reason", JSON.stringify({ reason: 5 })],
    ["a non-object body", "null"],
  ])("returns 400 for %s", async (_label, body) => {
    expect((await POST(req("POST", body), ctx("boss"))).status).toBe(400);
    expect(requestMeeting).not.toHaveBeenCalled();
  });

  it.each([400, 404])("passes a %i from the lib through", async (status) => {
    requestMeeting.mockRejectedValue(new HttpError(status, "x"));
    expect((await POST(req("POST"), ctx("boss"))).status).toBe(status);
  });
});

describe("DELETE /api/meeting/[targetId]", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await DELETE(req("DELETE"), ctx("boss"))).status).toBe(401);
  });

  it("cancels and returns requested = false", async () => {
    cancelMeeting.mockResolvedValue({ targetId: "boss", requested: false });
    const res = await DELETE(req("DELETE"), ctx("boss"));
    expect(await res.json()).toEqual({ targetId: "boss", requested: false });
    expect(cancelMeeting).toHaveBeenCalledWith("nv1", "boss");
  });
});
