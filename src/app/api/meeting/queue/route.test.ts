import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const getMeetingQueue = vi.hoisted(() => vi.fn());
const inviteMeeting = vi.hoisted(() => vi.fn());
const dismissMeeting = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/meeting", () => ({ getMeetingQueue, inviteMeeting, dismissMeeting }));

import { DELETE } from "./[requestId]/route";
import { POST as INVITE } from "./[requestId]/invite/route";
import { GET } from "./route";

const ctx = (requestId: string) => ({ params: Promise.resolve({ requestId }) });
const req = (method: string) => new Request("http://localhost/api/meeting/queue/r1", { method });
const queue = { items: [] };

const calls = {
  "GET /api/meeting/queue": () => GET(),
  "POST /api/meeting/queue/[requestId]/invite": () => INVITE(req("POST"), ctx("r1")),
  "DELETE /api/meeting/queue/[requestId]": () => DELETE(req("DELETE"), ctx("r1")),
};

beforeEach(() => {
  for (const fn of [requireRole, getMeetingQueue, inviteMeeting, dismissMeeting]) fn.mockReset();
  requireRole.mockResolvedValue({ id: "boss", role: "BOSS" });
  getMeetingQueue.mockResolvedValue(queue);
  inviteMeeting.mockResolvedValue(queue);
  dismissMeeting.mockResolvedValue(queue);
});

describe.each(Object.entries(calls))("%s", (_name, call) => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await call()).status).toBe(401);
  });

  it("returns 403 for STAFF and requires BOSS or ADMIN", async () => {
    requireRole.mockRejectedValue(new HttpError(403, "Không có quyền"));
    expect((await call()).status).toBe(403);
    expect(requireRole).toHaveBeenCalledWith("BOSS", "ADMIN");
    expect(getMeetingQueue).not.toHaveBeenCalled();
    expect(inviteMeeting).not.toHaveBeenCalled();
    expect(dismissMeeting).not.toHaveBeenCalled();
  });

  it("returns the caller's MeetingQueue", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(queue);
  });
});

describe("queue actions", () => {
  it("act only on the caller's own queue", async () => {
    await GET();
    await INVITE(req("POST"), ctx("r1"));
    await DELETE(req("DELETE"), ctx("r2"));
    expect(getMeetingQueue).toHaveBeenCalledWith("boss");
    expect(inviteMeeting).toHaveBeenCalledWith("boss", "r1");
    expect(dismissMeeting).toHaveBeenCalledWith("boss", "r2");
  });

  it("pass a 404 from the lib through", async () => {
    inviteMeeting.mockRejectedValue(new HttpError(404, "x"));
    dismissMeeting.mockRejectedValue(new HttpError(404, "x"));
    expect((await INVITE(req("POST"), ctx("x"))).status).toBe(404);
    expect((await DELETE(req("DELETE"), ctx("x"))).status).toBe(404);
  });
});
