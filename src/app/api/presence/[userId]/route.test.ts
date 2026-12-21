import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const setPresence = vi.hoisted(() => vi.fn());
const getPresenceCard = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/presence", () => ({ setPresence, getPresenceCard }));

import { PUT } from "./route";

function call(userId: string, body: unknown) {
  const req = new Request(`http://localhost/api/presence/${userId}`, { method: "PUT", body: JSON.stringify(body) });
  return PUT(req, { params: Promise.resolve({ userId }) });
}

function signedInAs(role: "BOSS" | "STAFF" | "ADMIN") {
  requireRole.mockImplementation(async (...roles: string[]) => {
    if (roles.length > 0 && !roles.includes(role)) throw new HttpError(403, "Không có quyền");
    return { id: "admin", name: "Admin", email: "admin@congty.vn", role };
  });
}

beforeEach(() => {
  requireRole.mockReset();
  setPresence.mockReset();
  getPresenceCard.mockReset();
});

describe("PUT /api/presence/[userId]", () => {
  it("returns 403 for BOSS and STAFF", async () => {
    signedInAs("BOSS");
    expect((await call("boss", { status: "BUSY" })).status).toBe(403);
    signedInAs("STAFF");
    expect((await call("boss", { status: "BUSY" })).status).toBe(403);
    expect(setPresence).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown user", async () => {
    signedInAs("ADMIN");
    setPresence.mockRejectedValue(new HttpError(404, "Không tìm thấy người dùng"));
    expect((await call("ghost", { status: "BUSY" })).status).toBe(404);
  });

  it("lets ADMIN set someone else's status and returns their card", async () => {
    signedInAs("ADMIN");
    getPresenceCard.mockResolvedValue({ userId: "boss", status: "OFF" });
    const res = await call("boss", { status: "OFF" });
    expect(res.status).toBe(200);
    expect(setPresence).toHaveBeenCalledWith("boss", { status: "OFF" }, expect.any(Date));
    expect(getPresenceCard).toHaveBeenCalledWith("boss", "admin", expect.any(Date));
  });
});
