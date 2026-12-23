import { describe, expect, it } from "vitest";
import { createThrottle } from "./throttle";

describe("createThrottle", () => {
  it("allows `limit` attempts per window, per key", () => {
    const t = createThrottle({ limit: 2, windowMs: 1000 });
    expect([t.take("a", 0), t.take("a", 1), t.take("a", 2)]).toEqual([true, true, false]);
    expect(t.take("b", 2)).toBe(true);
    expect(t.take("a", 999)).toBe(false);
    expect(t.take("a", 1000)).toBe(true);
  });

  it("refunds one attempt and clears a key", () => {
    const t = createThrottle({ limit: 1, windowMs: 1000 });
    t.take("a", 0);
    t.refund("a");
    expect(t.take("a", 1)).toBe(true);
    expect(t.take("a", 2)).toBe(false);
    t.clear("a");
    expect(t.take("a", 3)).toBe(true);
    t.refund("unknown");
  });
});
