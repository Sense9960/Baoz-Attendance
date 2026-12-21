import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { errorResponse, HttpError } from "./http";

describe("errorResponse", () => {
  it("uses the status of an HttpError", async () => {
    const res = errorResponse(new HttpError(403, "Không có quyền"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Không có quyền" });
  });

  it("returns 400 with issues for a Zod error", async () => {
    const parsed = z.object({ status: z.string() }).safeParse({});
    const res = errorResponse(parsed.error);
    expect(res.status).toBe(400);
    expect((await res.json()).issues).toHaveLength(1);
  });

  it("returns 500 for anything else", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = errorResponse(new Error("boom"));
    expect(res.status).toBe(500);
    spy.mockRestore();
  });
});
