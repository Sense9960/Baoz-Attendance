import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const listMyMeetings = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/meeting", () => ({ listMyMeetings }));

import { GET } from "./route";

beforeEach(() => {
  requireRole.mockReset();
  listMyMeetings.mockReset();
  requireRole.mockResolvedValue({ id: "nv1", role: "STAFF" });
});

describe("GET /api/meeting", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await GET()).status).toBe(401);
    expect(listMyMeetings).not.toHaveBeenCalled();
  });

  it("lets any signed-in user list their own requests", async () => {
    listMyMeetings.mockResolvedValue({ requests: [] });
    const res = await GET();
    expect(await res.json()).toEqual({ requests: [] });
    expect(requireRole).toHaveBeenCalledWith();
    expect(listMyMeetings).toHaveBeenCalledWith("nv1");
  });
});
