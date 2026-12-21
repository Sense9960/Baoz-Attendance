import { describe, expect, it } from "vitest";
import { safeCallbackPath } from "./redirect";

describe("safeCallbackPath", () => {
  it("keeps local paths and query strings", () => {
    expect(safeCallbackPath("/me")).toBe("/me");
    expect(safeCallbackPath("/?tab=1")).toBe("/?tab=1");
  });

  it("reduces absolute URLs to their path, so other hosts are never used", () => {
    expect(safeCallbackPath("http://localhost:3000/me")).toBe("/me");
    expect(safeCallbackPath("https://evil.example/steal")).toBe("/steal");
    expect(safeCallbackPath("//evil.example/x")).toBe("/x");
  });

  it("falls back to / for empty, non-string or login targets", () => {
    expect(safeCallbackPath("")).toBe("/");
    expect(safeCallbackPath(null)).toBe("/");
    expect(safeCallbackPath(42)).toBe("/");
    expect(safeCallbackPath("/login")).toBe("/");
  });
});
