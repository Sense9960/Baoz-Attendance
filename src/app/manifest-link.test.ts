import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { metadata } from "./layout";
import RootLayout from "./layout";
import { GET } from "./manifest.webmanifest/route";

vi.mock("next/font/google", () => ({
  Nunito: () => ({ variable: "nunito" }),
  Geist_Mono: () => ({ variable: "mono" }),
}));
vi.mock("./globals.css", () => ({}));
vi.mock("@/components/RegisterServiceWorker", () => ({ RegisterServiceWorker: () => null }));

describe("manifest link", () => {
  it("is rendered once, with credentials", () => {
    const html = renderToStaticMarkup(createElement(RootLayout, null, null));
    const links = html.match(/<link[^>]*rel="manifest"[^>]*>/g) ?? [];

    expect(links).toHaveLength(1);
    expect(links[0]).toContain('href="/manifest.webmanifest"');
    expect(links[0]).toMatch(/crossorigin="use-credentials"/i);
  });

  it("is not duplicated by Next metadata", () => {
    expect(metadata.manifest).toBeUndefined();
    expect(existsSync("src/app/manifest.ts")).toBe(false);
  });

  it("is still served at /manifest.webmanifest", async () => {
    const res = GET();

    expect(res.headers.get("content-type")).toBe("application/manifest+json");
    expect(await res.json()).toMatchObject({ start_url: "/", display: "standalone" });
  });
});
