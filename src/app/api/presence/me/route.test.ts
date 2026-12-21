import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const setPresence = vi.hoisted(() => vi.fn());
const getMyPresence = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/presence", () => ({ setPresence, getMyPresence }));

import { GET, PUT } from "./route";

const BOSS = { id: "boss", name: "Anh Minh", email: "boss@congty.vn", role: "BOSS" };

function put(body: string) {
  return new Request("http://localhost/api/presence/me", { method: "PUT", body });
}

// Mimics lib/auth requireRole() with a fixed signed-in role.
function signedInAs(role: "BOSS" | "STAFF" | "ADMIN") {
  requireRole.mockImplementation(async (...roles: string[]) => {
    if (roles.length > 0 && !roles.includes(role)) throw new HttpError(403, "Không có quyền");
    return { ...BOSS, role };
  });
}

beforeEach(() => {
  requireRole.mockReset();
  setPresence.mockReset();
  getMyPresence.mockReset();
  getMyPresence.mockResolvedValue({ userId: "boss", status: "BUSY", watcherCount: 0 });
});

describe("PUT /api/presence/me", () => {
  it("returns 403 for STAFF and writes nothing", async () => {
    signedInAs("STAFF");
    const res = await PUT(put(JSON.stringify({ status: "BUSY" })));
    expect(res.status).toBe(403);
    expect(setPresence).not.toHaveBeenCalled();
  });

  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    const res = await PUT(put(JSON.stringify({ status: "BUSY" })));
    expect(res.status).toBe(401);
  });

  it("returns 400 on malformed JSON", async () => {
    signedInAs("BOSS");
    const res = await PUT(put("{oops"));
    expect(res.status).toBe(400);
    expect(setPresence).not.toHaveBeenCalled();
  });

  it("returns 400 with Zod issues on an invalid body", async () => {
    signedInAs("BOSS");
    const res = await PUT(put(JSON.stringify({ status: "SLEEPING" })));
    expect(res.status).toBe(400);
    expect((await res.json()).issues.length).toBeGreaterThan(0);
  });

  it("returns 400 when minutes and until are both sent", async () => {
    signedInAs("BOSS");
    const res = await PUT(put(JSON.stringify({ status: "BUSY", minutes: 15, until: "2026-12-22T04:00:00Z" })));
    expect(res.status).toBe(400);
  });

  it("sets the caller's own status and returns MyPresence", async () => {
    signedInAs("BOSS");
    const res = await PUT(put(JSON.stringify({ status: "BUSY", note: "Họp", minutes: 15 })));
    expect(res.status).toBe(200);
    expect(setPresence).toHaveBeenCalledWith("boss", { status: "BUSY", note: "Họp", minutes: 15 }, expect.any(Date));
    expect(await res.json()).toMatchObject({ userId: "boss", watcherCount: 0 });
  });
});

describe("GET /api/presence/me", () => {
  it("returns 403 for STAFF", async () => {
    signedInAs("STAFF");
    expect((await GET()).status).toBe(403);
  });

  it("returns MyPresence for BOSS", async () => {
    signedInAs("BOSS");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(getMyPresence).toHaveBeenCalledWith("boss");
  });
});
