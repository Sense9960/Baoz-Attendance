import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const setPresenceFor = vi.hoisted(() => vi.fn());
const getPresenceCard = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/presence", () => ({ setPresenceFor, getPresenceCard }));

import { PUT } from "./route";

function call(userId: string, body: unknown) {
  const req = new Request(`http://localhost/api/presence/${userId}`, { method: "PUT", body: JSON.stringify(body) });
  return PUT(req, { params: Promise.resolve({ userId }) });
}

function signedInAs(role: "BOSS" | "STAFF" | "ADMIN" | "SECRETARY") {
  requireRole.mockImplementation(async (...roles: string[]) => {
    if (roles.length > 0 && !roles.includes(role)) throw new HttpError(403, "Không có quyền");
    return { id: "admin", name: "Admin", email: "admin@congty.vn", role };
  });
}

beforeEach(() => {
  requireRole.mockReset();
  setPresenceFor.mockReset();
  getPresenceCard.mockReset();
});

describe("PUT /api/presence/[userId]", () => {
  it("returns 403 for BOSS and STAFF", async () => {
    signedInAs("BOSS");
    expect((await call("boss", { status: "BUSY" })).status).toBe(403);
    signedInAs("STAFF");
    expect((await call("boss", { status: "BUSY" })).status).toBe(403);
    expect(setPresenceFor).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown user", async () => {
    signedInAs("ADMIN");
    setPresenceFor.mockRejectedValue(new HttpError(404, "Không tìm thấy người dùng"));
    expect((await call("ghost", { status: "BUSY" })).status).toBe(404);
  });

  it("passes the caller's role on, so the lib can restrict a SECRETARY", async () => {
    signedInAs("SECRETARY");
    getPresenceCard.mockResolvedValue({ userId: "boss", status: "BUSY" });
    expect((await call("boss", { status: "BUSY" })).status).toBe(200);
    expect(setPresenceFor).toHaveBeenCalledWith("SECRETARY", "boss", { status: "BUSY" }, expect.any(Date));
  });

  it("lets ADMIN set someone else's status and returns their card", async () => {
    signedInAs("ADMIN");
    getPresenceCard.mockResolvedValue({ userId: "boss", status: "OFF" });
    const res = await call("boss", { status: "OFF" });
    expect(res.status).toBe(200);
    expect(setPresenceFor).toHaveBeenCalledWith("ADMIN", "boss", { status: "OFF" }, expect.any(Date));
    expect(getPresenceCard).toHaveBeenCalledWith("boss", "admin", expect.any(Date));
  });
});
