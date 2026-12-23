import { afterEach, describe, expect, it, vi } from "vitest";
import { apiJson, markSigningOut } from "./api-client";

function browser(pathname: string, search = "") {
  const assign = vi.fn();
  vi.stubGlobal("window", { location: { pathname, search, assign } });
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
  return assign;
}

afterEach(() => vi.unstubAllGlobals());

describe("apiJson on 401", () => {
  it("goes to the sign-in page with the expired flag and the current page", async () => {
    const assign = browser("/admin", "?a=1");
    await expect(apiJson("/api/x")).rejects.toThrow();
    expect(assign).toHaveBeenCalledWith("/login?expired=1&callbackUrl=%2Fadmin%3Fa%3D1");
  });

  it("stays quiet after the user signed out on purpose", async () => {
    const assign = browser("/");
    markSigningOut();
    await expect(apiJson("/api/x")).rejects.toThrow();
    expect(assign).not.toHaveBeenCalled();
  });
});
