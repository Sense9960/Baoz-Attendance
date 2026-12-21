// Pure state of the realtime board (used by usePresenceStream). No React, no fetch,
// so it is unit-testable in Node.
import type { PresenceCard, PresenceEvent } from "@/lib/presence-contract";

export type PresenceStreamStatus = "loading" | "ready" | "error";

export type PresenceStreamState = {
  cards: PresenceCard[];
  status: PresenceStreamStatus;
  // false only after the SSE connection reported an error. Starts true so the
  // "reconnecting" line does not flash while the first connection opens.
  connected: boolean;
};

export type PresenceStreamAction =
  | { type: "reload" } // user pressed "Thử lại": show the loading state again
  | { type: "loaded"; cards: PresenceCard[] } // GET /api/presence succeeded
  | { type: "loadFailed" }
  | { type: "event"; event: PresenceEvent }
  | { type: "connected" }
  | { type: "disconnected" };

export const initialPresenceStreamState: PresenceStreamState = {
  cards: [],
  status: "loading",
  connected: true,
};

function isNewer(a: PresenceCard, b: PresenceCard): boolean {
  return Date.parse(a.updatedAt) > Date.parse(b.updatedAt);
}

// A full list (GET or snapshot) decides membership and order; a card we already hold
// that is strictly newer wins, so a slow GET cannot undo an update that arrived first.
export function applyCardList(prev: PresenceCard[], incoming: PresenceCard[]): PresenceCard[] {
  const byId = new Map(prev.map((c) => [c.userId, c]));
  return incoming.map((card) => {
    const held = byId.get(card.userId);
    return held && isNewer(held, card) ? held : card;
  });
}

// Replaces the card with the same userId in place (order kept); unknown → appended.
// An update older than the held card is ignored.
export function applyCardUpdate(prev: PresenceCard[], card: PresenceCard): PresenceCard[] {
  const index = prev.findIndex((c) => c.userId === card.userId);
  if (index === -1) return [...prev, card];
  if (isNewer(prev[index]!, card)) return prev;
  const next = prev.slice();
  next[index] = card;
  return next;
}

export function presenceStreamReducer(state: PresenceStreamState, action: PresenceStreamAction): PresenceStreamState {
  switch (action.type) {
    case "reload":
      return { ...state, status: "loading" };
    case "loaded":
      return { ...state, status: "ready", cards: applyCardList(state.cards, action.cards) };
    case "loadFailed":
      // A failed background refetch keeps the board that is already shown.
      return state.status === "ready" ? state : { ...state, status: "error" };
    case "event":
      if (action.event.type === "snapshot") {
        return { status: "ready", connected: true, cards: applyCardList(state.cards, action.event.cards) };
      }
      if (action.event.type === "update") {
        return { ...state, cards: applyCardUpdate(state.cards, action.event.card) };
      }
      // `meeting`: the board is unchanged; the hook bumps meetingVersion instead.
      return state;
    case "connected":
      return state.connected ? state : { ...state, connected: true };
    case "disconnected":
      return state.connected ? { ...state, connected: false } : state;
  }
}

// Whether an SSE event should bump the hook's `meetingVersion` (= "refetch the Xin gặp
// data"): every `meeting` event, and a `snapshot` after the first one (a reconnect, so
// `meeting` events may have been missed meanwhile).
export function bumpsMeetingVersion(event: PresenceEvent, hadSnapshot: boolean): boolean {
  return event.type === "meeting" || (event.type === "snapshot" && hadSnapshot);
}

// Parses the `data` of an SSE message; null when it is not a PresenceEvent.
export function parsePresenceEvent(data: string): PresenceEvent | null {
  try {
    const value = JSON.parse(data) as Partial<PresenceEvent> | null;
    if (value?.type === "snapshot" && Array.isArray(value.cards)) return value as PresenceEvent;
    if (value?.type === "update" && value.card && typeof value.card.userId === "string") {
      return value as PresenceEvent;
    }
    if (value?.type === "meeting" && typeof value.targetId === "string") {
      return { type: "meeting", targetId: value.targetId };
    }
  } catch {
    // not JSON
  }
  return null;
}
