// Keyboard shortcuts for the status panel: keys 1–5 pick the statuses in the
// order of STATUS_VALUES (the same order as the buttons on screen).
import { STATUS_VALUES, type Status } from "@/lib/presence-contract";

export type ShortcutKeyEvent = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat: boolean;
  isComposing?: boolean;
  target: EventTarget | null;
};

// "1".."5" for each status, as shown on the buttons.
export function shortcutKeyFor(status: Status): string {
  return String(STATUS_VALUES.indexOf(status) + 1);
}

// True while the user types in a field (note, time picker…): digits must go there.
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

// The status a key press selects, or null when the key is not a shortcut here.
export function statusFromShortcut(e: ShortcutKeyEvent): Status | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return null;
  if (isTypingTarget(e.target)) return null;
  if (!/^[1-9]$/.test(e.key)) return null;
  return STATUS_VALUES[Number(e.key) - 1] ?? null;
}
