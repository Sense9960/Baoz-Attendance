import { describe, expect, it } from "vitest";
import { generatePassword, hashPassword, verifyPassword } from "./password";

describe("password", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("secret-123");
    expect(hash).not.toBe("secret-123");
    expect(await verifyPassword("secret-123", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });

  it("generates passwords of the requested length without ambiguous chars", () => {
    const pw = generatePassword(16);
    expect(pw).toHaveLength(16);
    expect(pw).not.toMatch(/[0O1lI]/);
    expect(generatePassword()).not.toBe(generatePassword());
  });
});
