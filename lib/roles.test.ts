import { describe, expect, it } from "vitest";
import { hasRole, isRole, STATUS_EDITOR_ROLES } from "./roles";

describe("isRole", () => {
  it("accepts only the three known roles", () => {
    expect(isRole("BOSS")).toBe(true);
    expect(isRole("STAFF")).toBe(true);
    expect(isRole("ADMIN")).toBe(true);
    expect(isRole("ROOT")).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });
});

describe("hasRole", () => {
  it("lets BOSS and ADMIN edit status but never STAFF", () => {
    expect(hasRole({ role: "BOSS" }, STATUS_EDITOR_ROLES)).toBe(true);
    expect(hasRole({ role: "ADMIN" }, STATUS_EDITOR_ROLES)).toBe(true);
    expect(hasRole({ role: "STAFF" }, STATUS_EDITOR_ROLES)).toBe(false);
  });

  it("treats an empty role list as any signed-in user", () => {
    expect(hasRole({ role: "STAFF" }, [])).toBe(true);
  });

  it("rejects missing users or roles", () => {
    expect(hasRole(null, [])).toBe(false);
    expect(hasRole(undefined, ["ADMIN"])).toBe(false);
    expect(hasRole({ role: null }, [])).toBe(false);
  });
});
