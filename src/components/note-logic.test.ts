import { describe, expect, it } from "vitest";
import { noteForSave } from "./note-logic";

const base = { status: "BUSY", nextStatus: "BUSY", saved: "Họp phòng 3", draft: "Họp phòng 3" } as const;

describe("noteForSave", () => {
  it("drops the old note when the status changes", () => {
    expect(noteForSave({ ...base, nextStatus: "AVAILABLE" })).toBe("");
  });

  it("sends an unsaved new note with the new status", () => {
    expect(noteForSave({ ...base, nextStatus: "AWAY", draft: "Đi ăn trưa" })).toBe("Đi ăn trưa");
  });

  it("drops the old note when the draft was emptied or is only spaces", () => {
    expect(noteForSave({ ...base, nextStatus: "AWAY", draft: "   " })).toBe("");
    expect(noteForSave({ ...base, nextStatus: "AWAY", draft: "Họp phòng 3 " })).toBe("");
  });

  it("keeps the note for the same status (timer, hidden switch, tapping again)", () => {
    expect(noteForSave(base)).toBe("Họp phòng 3");
    expect(noteForSave({ ...base, draft: "" })).toBe("Họp phòng 3");
    expect(noteForSave({ ...base, draft: "Gõ dở" })).toBe("Gõ dở");
  });
});
