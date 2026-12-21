import { describe, expect, it } from "vitest";
import { isTypingTarget, shortcutKeyFor, statusFromShortcut, type ShortcutKeyEvent } from "./status-shortcuts";

function press(key: string, extra: Partial<ShortcutKeyEvent> = {}): ShortcutKeyEvent {
  return { key, ctrlKey: false, metaKey: false, altKey: false, repeat: false, target: null, ...extra };
}

describe("statusFromShortcut", () => {
  it("maps 1–5 to the statuses in button order", () => {
    expect(["1", "2", "3", "4", "5"].map((k) => statusFromShortcut(press(k)))).toEqual([
      "AVAILABLE",
      "BUSY",
      "DND",
      "AWAY",
      "OFF",
    ]);
  });

  it("ignores other keys", () => {
    for (const k of ["0", "6", "9", "a", "Enter", " "]) expect(statusFromShortcut(press(k))).toBeNull();
  });

  it("ignores key combos, auto-repeat and IME composition", () => {
    expect(statusFromShortcut(press("1", { ctrlKey: true }))).toBeNull();
    expect(statusFromShortcut(press("1", { metaKey: true }))).toBeNull();
    expect(statusFromShortcut(press("1", { altKey: true }))).toBeNull();
    expect(statusFromShortcut(press("1", { repeat: true }))).toBeNull();
    expect(statusFromShortcut(press("1", { isComposing: true }))).toBeNull();
  });

  it("ignores digits typed into a field", () => {
    const input = { tagName: "INPUT" } as unknown as EventTarget;
    expect(statusFromShortcut(press("2", { target: input }))).toBeNull();
  });
});

describe("isTypingTarget", () => {
  it("detects inputs, textareas, selects and contenteditable", () => {
    for (const tagName of ["INPUT", "textarea", "SELECT"]) {
      expect(isTypingTarget({ tagName } as unknown as EventTarget)).toBe(true);
    }
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: "BUTTON" } as unknown as EventTarget)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("shortcutKeyFor", () => {
  it("returns the digit shown on each button", () => {
    expect(shortcutKeyFor("AVAILABLE")).toBe("1");
    expect(shortcutKeyFor("OFF")).toBe("5");
  });
});
