// Pure helpers for the "Báo khi rảnh" button (no React, no browser APIs).
import type { PresenceCard } from "@/lib/presence-contract";
import { COMMON_TEXT, WATCH_TEXT } from "@/lib/ui-text";

// Outcome of ensurePushSubscription() in push-client.ts.
export type PushSetupResult = "subscribed" | "denied" | "unsupported" | "not-configured" | "failed";

// local override on top of the cards: { targetId: watching }
export type WatchOverrides = Record<string, boolean>;

// Hidden cards (status null) still get the button; AVAILABLE cards and the viewer's own card do not.
export function canShowWatchButton(card: Pick<PresenceCard, "userId" | "status">, viewerId?: string | null): boolean {
  if (card.status === "AVAILABLE") return false;
  return card.userId !== viewerId;
}

export function isWatching(card: Pick<PresenceCard, "userId" | "watching">, overrides: WatchOverrides): boolean {
  return overrides[card.userId] ?? card.watching;
}

// Drop overrides the server has caught up with (card carries the same value) and
// overrides for people no longer on the board. Returns the same object when nothing changed.
export function pruneOverrides(
  cards: readonly Pick<PresenceCard, "userId" | "watching">[],
  overrides: WatchOverrides,
): WatchOverrides {
  const byId = new Map(cards.map((c) => [c.userId, c.watching]));
  let next: WatchOverrides | null = null;
  for (const [id, value] of Object.entries(overrides)) {
    if (byId.get(id) === value || !byId.has(id)) {
      next ??= { ...overrides };
      delete next[id];
    }
  }
  return next ?? overrides;
}

// Web Push applicationServerKey: base64url string -> bytes.
export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export type PushHint = { message: string; showInstallLink: boolean } | null;

// Note shown under the button after a successful watch, depending on push setup.
export function pushResultToHint(result: PushSetupResult): PushHint {
  switch (result) {
    case "denied":
      return { message: WATCH_TEXT.permissionDenied, showInstallLink: false };
    case "unsupported":
      return { message: WATCH_TEXT.installHint, showInstallLink: true };
    case "failed":
      return { message: WATCH_TEXT.noPush, showInstallLink: false };
    case "not-configured":
      return { message: WATCH_TEXT.notConfigured, showInstallLink: false };
    case "subscribed":
      return null;
  }
}

// Message for a failed POST/DELETE /api/watch/{id}.
export function watchErrorMessage(status: number | undefined): string {
  if (status === 0) return COMMON_TEXT.offline;
  return status === 409 ? WATCH_TEXT.alreadyAvailable : WATCH_TEXT.error;
}
