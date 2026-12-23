import { describe, expect, it } from "vitest";
import type { AdminUser } from "@/lib/account-contract";
import { ADMIN_TEXT } from "@/lib/ui-text";
import { adminErrorMessage, canBeOnBoard, upsertUser } from "./admin-logic";

const user = (id: string, name = id): AdminUser => ({
  id,
  name,
  title: null,
  email: `${id}@congty.vn`,
  role: "STAFF",
  showStatus: false,
  active: true,
  mustChangePassword: false,
});

describe("admin helpers", () => {
  it("allows only BOSS and ADMIN on the board", () => {
    expect(["BOSS", "ADMIN", "STAFF", "SECRETARY"].map((r) => canBeOnBoard(r as AdminUser["role"]))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it("replaces an account in place and puts a new one first", () => {
    const list = [user("a"), user("b")];
    expect(upsertUser(list, user("b", "B2")).map((u) => u.name)).toEqual(["a", "B2"]);
    expect(upsertUser(list, user("c")).map((u) => u.id)).toEqual(["c", "a", "b"]);
  });

  it("shows server messages only for expected errors", () => {
    expect(adminErrorMessage(409, "Email này đã có tài khoản")).toBe("Email này đã có tài khoản");
    expect(adminErrorMessage(500, "Internal")).toBe(ADMIN_TEXT.error);
    expect(adminErrorMessage(undefined, "x")).toBe(ADMIN_TEXT.error);
  });
});
