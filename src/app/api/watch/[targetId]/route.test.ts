import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const addWatch = vi.hoisted(() => vi.fn());
const removeWatch = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/watch", () => ({ addWatch, removeWatch }));

import { DELETE, POST } from "./route";

const ctx = (targetId: string) => ({ params: Promise.resolve({ targetId }) });
const req = (method: string) => new Request("http://localhost/api/watch/boss", { method });

beforeEach(() => {
  requireRole.mockReset();
  addWatch.mockReset();
  removeWatch.mockReset();
  requireRole.mockResolvedValue({ id: "nv1", role: "STAFF" });
});

describe("POST /api/watch/[targetId]", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await POST(req("POST"), ctx("boss"))).status).toBe(401);
    expect(addWatch).not.toHaveBeenCalled();
  });

  it("lets STAFF register and returns the WatchResult", async () => {
    addWatch.mockResolvedValue({ targetId: "boss", watching: true });
    const res = await POST(req("POST"), ctx("boss"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ targetId: "boss", watching: true });
    expect(addWatch).toHaveBeenCalledWith("nv1", "boss");
  });

  it.each([400, 404, 409])("passes a %i from the lib through", async (status) => {
    addWatch.mockRejectedValue(new HttpError(status, "x"));
    expect((await POST(req("POST"), ctx("boss"))).status).toBe(status);
  });
});

describe("DELETE /api/watch/[targetId]", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await DELETE(req("DELETE"), ctx("boss"))).status).toBe(401);
  });

  it("cancels and returns watching = false", async () => {
    removeWatch.mockResolvedValue({ targetId: "boss", watching: false });
    const res = await DELETE(req("DELETE"), ctx("boss"));
    expect(await res.json()).toEqual({ targetId: "boss", watching: false });
    expect(removeWatch).toHaveBeenCalledWith("nv1", "boss");
  });
});
