import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const listWatches = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/watch", () => ({ listWatches }));

import { GET } from "./route";

beforeEach(() => {
  requireRole.mockReset();
  listWatches.mockReset();
});

describe("GET /api/watch", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await GET()).status).toBe(401);
    expect(listWatches).not.toHaveBeenCalled();
  });

  it("returns the caller's WatchList (STAFF allowed)", async () => {
    requireRole.mockResolvedValue({ id: "nv1", role: "STAFF" });
    listWatches.mockResolvedValue({ targetIds: ["boss"] });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ targetIds: ["boss"] });
    expect(requireRole).toHaveBeenCalledWith();
    expect(listWatches).toHaveBeenCalledWith("nv1");
  });
});
