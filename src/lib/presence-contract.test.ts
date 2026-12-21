import { describe, expect, it } from "vitest";
import { presenceUpdateSchema } from "@/lib/presence-contract";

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
