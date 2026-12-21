import { describe, expect, it } from "vitest";
import { WATCH_TEXT } from "@/lib/ui-text";
import {
  canShowWatchButton,
  isWatching,
  pruneOverrides,
  pushResultToHint,
  urlBase64ToUint8Array,
  watchErrorMessage,
} from "./watch-logic";

describe("canShowWatchButton", () => {
  it("shows for a busy person who is not me", () => {
    expect(canShowWatchButton({ userId: "a", status: "BUSY" }, "me")).toBe(true);
  });
  it("shows for a hidden card (status null)", () => {
    expect(canShowWatchButton({ userId: "a", status: null }, "me")).toBe(true);
  });
  it("hides for AVAILABLE and for my own card", () => {
    expect(canShowWatchButton({ userId: "a", status: "AVAILABLE" }, "me")).toBe(false);
    expect(canShowWatchButton({ userId: "me", status: "AWAY" }, "me")).toBe(false);
  });
});

describe("isWatching / pruneOverrides", () => {
  const cards = [
    { userId: "a", watching: false },
    { userId: "b", watching: true },
  ];

  it("override wins over the card", () => {
    expect(isWatching(cards[0], { a: true })).toBe(true);
    expect(isWatching(cards[0], {})).toBe(false);
  });

  it("clears an override once the card matches it", () => {
    expect(pruneOverrides(cards, { a: true, b: true })).toEqual({ a: true });
  });

  it("keeps the same object when nothing changes", () => {
    const overrides = { a: true };
    expect(pruneOverrides(cards, overrides)).toBe(overrides);
  });

  it("drops overrides for people no longer on the board", () => {
    expect(pruneOverrides(cards, { gone: true })).toEqual({});
  });
});

describe("urlBase64ToUint8Array", () => {
  it("decodes url-safe base64 without padding", () => {
    expect(Array.from(urlBase64ToUint8Array("-_8"))).toEqual([251, 255]);
    expect(Array.from(urlBase64ToUint8Array("AQID"))).toEqual([1, 2, 3]);
  });
});

describe("pushResultToHint", () => {
  it("maps each result to a message", () => {
    expect(pushResultToHint("subscribed")).toBeNull();
    expect(pushResultToHint("denied")).toEqual({ message: WATCH_TEXT.permissionDenied, showInstallLink: false });
    expect(pushResultToHint("unsupported")?.showInstallLink).toBe(true);
    expect(pushResultToHint("failed")?.message).toBe(WATCH_TEXT.noPush);
    expect(pushResultToHint("not-configured")?.message).toBe(WATCH_TEXT.notConfigured);
  });
});

describe("watchErrorMessage", () => {
  it("explains 409 and falls back to a generic error", () => {
    expect(watchErrorMessage(409)).toBe(WATCH_TEXT.alreadyAvailable);
    expect(watchErrorMessage(500)).toBe(WATCH_TEXT.error);
    expect(watchErrorMessage(undefined)).toBe(WATCH_TEXT.error);
  });
});
