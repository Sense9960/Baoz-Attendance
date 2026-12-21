import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { errorResponse, HttpError, readJsonBody, readOptionalJsonBody } from "./http";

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

describe("readJsonBody", () => {
  it("returns the parsed JSON body", async () => {
    const req = new Request("http://x/api", { method: "PUT", body: JSON.stringify({ a: 1 }) });
    await expect(readJsonBody(req)).resolves.toEqual({ a: 1 });
  });

  it("throws HttpError(400) on malformed JSON", async () => {
    const req = new Request("http://x/api", { method: "PUT", body: "{not json" });
    await expect(readJsonBody(req)).rejects.toMatchObject({ status: 400 });
  });

  it("throws HttpError(400) on an empty body", async () => {
    const req = new Request("http://x/api", { method: "PUT" });
    await expect(readJsonBody(req)).rejects.toBeInstanceOf(HttpError);
  });
});

describe("readOptionalJsonBody", () => {
  it("returns {} for an empty or blank body", async () => {
    await expect(readOptionalJsonBody(new Request("http://x/api", { method: "POST" }))).resolves.toEqual({});
    await expect(readOptionalJsonBody(new Request("http://x/api", { method: "POST", body: "  " }))).resolves.toEqual({});
  });

  it("returns the parsed JSON body", async () => {
    const req = new Request("http://x/api", { method: "POST", body: JSON.stringify({ reason: "a" }) });
    await expect(readOptionalJsonBody(req)).resolves.toEqual({ reason: "a" });
  });

  it("throws HttpError(400) on malformed JSON", async () => {
    const req = new Request("http://x/api", { method: "POST", body: "{not json" });
    await expect(readOptionalJsonBody(req)).rejects.toMatchObject({ status: 400 });
  });
});
