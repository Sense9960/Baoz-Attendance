import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

const requireRole = vi.hoisted(() => vi.fn());
const getVapidPublicKey = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ requireRole }));
vi.mock("@/lib/push", () => ({ getVapidPublicKey }));

import { GET } from "./route";

beforeEach(() => {
  requireRole.mockReset();
  getVapidPublicKey.mockReset();
  requireRole.mockResolvedValue({ id: "nv1", role: "STAFF" });
});

describe("GET /api/push/public-key", () => {
  it("returns 401 when signed out", async () => {
    requireRole.mockRejectedValue(new HttpError(401, "Chưa đăng nhập"));
    expect((await GET()).status).toBe(401);
  });

  it("returns the public key", async () => {
    getVapidPublicKey.mockReturnValue("PUBLIC");
    expect(await (await GET()).json()).toEqual({ publicKey: "PUBLIC" });
  });

  it("returns null when push is not configured", async () => {
    getVapidPublicKey.mockReturnValue(null);
    expect(await (await GET()).json()).toEqual({ publicKey: null });
  });
});
