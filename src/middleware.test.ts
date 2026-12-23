import { encode } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

// Before the imports: NextAuth() reads these when middleware.ts loads.
vi.hoisted(() => {
  vi.stubEnv("AUTH_SECRET", "test-secret-test-secret-test-secret");
  vi.stubEnv("AUTH_TRUST_HOST", "true");
});

import { middleware } from "./middleware";

const COOKIE = "authjs.session-token";
const HTML = "text/html,application/xhtml+xml,*/*;q=0.8";
let token: string;

beforeAll(async () => {
  token = await encode({
    token: { id: "nv1", role: "STAFF", sv: 0, name: "Nhân viên 1" },
    secret: process.env.AUTH_SECRET!,
    salt: COOKIE,
    maxAge: 2 * 86_400, // last opened 28 days ago
  });
});

type Options = { method?: string; accept?: string; cookie?: string | null; headers?: Record<string, string> };

function run(path: string, { method = "GET", accept = HTML, cookie = token, headers = {} }: Options = {}) {
  return middleware(
    new NextRequest(`http://localhost${path}`, {
      method,
      headers: { accept, "x-forwarded-proto": "http", ...(cookie ? { cookie: `${COOKIE}=${cookie}` } : {}), ...headers },
    }),
  );
}

describe("middleware session cookie", () => {
  it("renews the session for 30 days when a page is opened", async () => {
    const cookie = (await run("/")).headers.getSetCookie().find((c) => c.startsWith(`${COOKIE}=ey`));
    const days = (Date.parse(/Expires=([^;]+)/i.exec(cookie!)![1]!) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
  });

  // Each of these can arrive with, or after, the cookie of a sign-out or sign-in.
  it.each<[string, string, Options]>([
    ["a server action (sign-out)", "/", { method: "POST", accept: "text/x-component" }],
    ["a form posted without JavaScript", "/", { method: "POST" }],
    ["a prefetch or in-app navigation", "/account", { accept: "*/*" }],
    ["a page prerendered by the browser", "/", { headers: { "sec-purpose": "prefetch;prerender" } }],
    ["the sign-in page", "/login", {}],
    ["signing in with an old session", "/login", { method: "POST", accept: "text/x-component" }],
    ["signing in with a broken cookie", "/login", { method: "POST", accept: "text/x-component", cookie: "broken" }],
  ])("sends no session cookie with %s", async (_name, path, options) => {
    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await run(path, options);
    silence.mockRestore();
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(response.headers.get("location")).toBeNull(); // still let through
  });

  it("still sends signed-out visitors to /login, whatever the request", async () => {
    for (const accept of [HTML, "*/*"]) {
      const response = await run("/account", { cookie: null, accept });
      expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
    }
  });
});
