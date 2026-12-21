import { describe, expect, it } from "vitest";
import { presenceUpdateSchema, pushSubscriptionSchema, pushUnsubscribeSchema } from "@/lib/presence-contract";

describe("presenceUpdateSchema", () => {
  it("accepts a bare status", () => {
    expect(presenceUpdateSchema.parse({ status: "BUSY" })).toEqual({ status: "BUSY" });
  });

  it("trims the note and turns an empty note into null", () => {
    expect(presenceUpdateSchema.parse({ status: "BUSY", note: "  Họp khách  " }).note).toBe("Họp khách");
    expect(presenceUpdateSchema.parse({ status: "BUSY", note: "   " }).note).toBeNull();
  });

  it("rejects a note longer than 80 characters", () => {
    expect(presenceUpdateSchema.safeParse({ status: "BUSY", note: "x".repeat(81) }).success).toBe(false);
  });

  it("rejects an unknown status", () => {
    expect(presenceUpdateSchema.safeParse({ status: "SLEEPING" }).success).toBe(false);
  });

  it("accepts minutes or until, but not both", () => {
    expect(presenceUpdateSchema.safeParse({ status: "BUSY", minutes: 15 }).success).toBe(true);
    expect(presenceUpdateSchema.safeParse({ status: "BUSY", until: "2026-12-22T04:00:00Z" }).success).toBe(true);
    expect(
      presenceUpdateSchema.safeParse({ status: "BUSY", minutes: 15, until: "2026-12-22T04:00:00Z" }).success,
    ).toBe(false);
  });

  it("rejects a non-positive duration", () => {
    expect(presenceUpdateSchema.safeParse({ status: "BUSY", minutes: 0 }).success).toBe(false);
  });
});

describe("pushSubscriptionSchema", () => {
  const sub = { endpoint: "https://push.example.com/abc", expirationTime: null, keys: { p256dh: "p", auth: "a" } };

  it("accepts a browser PushSubscription.toJSON()", () => {
    expect(pushSubscriptionSchema.parse(sub).keys.auth).toBe("a");
  });

  it("rejects a missing key or a non-URL endpoint", () => {
    expect(pushSubscriptionSchema.safeParse({ ...sub, keys: { p256dh: "p" } }).success).toBe(false);
    expect(pushSubscriptionSchema.safeParse({ ...sub, endpoint: "nope" }).success).toBe(false);
  });

  it("unsubscribe needs only the endpoint", () => {
    expect(pushUnsubscribeSchema.parse({ endpoint: sub.endpoint })).toEqual({ endpoint: sub.endpoint });
  });
});
