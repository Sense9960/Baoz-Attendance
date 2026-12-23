import { describe, expect, it } from "vitest";
import type { PresenceCard } from "@/lib/presence-contract";
import {
  applyCardList,
  applyCardUpdate,
  bumpsMeetingVersion,
  initialPresenceStreamState,
  parsePresenceEvent,
  presenceStreamReducer,
  type PresenceStreamState,
} from "./presence-stream-state";

function card(userId: string, over: Partial<PresenceCard> = {}): PresenceCard {
  return {
    userId,
    name: userId,
    title: null,
    status: "AVAILABLE",
    note: null,
    until: null,
    hidden: false,
    updatedAt: "2026-12-22T03:00:00.000Z",
    watching: false,
    isBoss: true,
    ...over,
  };
}
const LATER = "2026-12-22T03:05:00.000Z";
const EARLIER = "2026-12-22T02:55:00.000Z";

describe("applyCardUpdate", () => {
  it("replaces the card in place, keeping order", () => {
    const prev = [card("a"), card("b"), card("c")];
    const next = applyCardUpdate(prev, card("b", { status: "BUSY", updatedAt: LATER }));
    expect(next.map((c) => c.userId)).toEqual(["a", "b", "c"]);
    expect(next[1]!.status).toBe("BUSY");
    expect(prev[1]!.status).toBe("AVAILABLE"); // not mutated
  });

  it("appends an unknown card", () => {
    expect(applyCardUpdate([card("a")], card("z")).map((c) => c.userId)).toEqual(["a", "z"]);
  });

  it("ignores an update older than the held card", () => {
    const prev = [card("a", { status: "BUSY", updatedAt: LATER })];
    expect(applyCardUpdate(prev, card("a", { updatedAt: EARLIER }))).toBe(prev);
  });

  it("applies an update with the same updatedAt (e.g. watching changed)", () => {
    const next = applyCardUpdate([card("a")], card("a", { watching: true }));
    expect(next[0]!.watching).toBe(true);
  });
});

describe("applyCardList", () => {
  it("takes membership and order from the incoming list", () => {
    const next = applyCardList([card("a"), card("b")], [card("c"), card("a")]);
    expect(next.map((c) => c.userId)).toEqual(["c", "a"]);
  });

  it("keeps a held card that is newer than the incoming one", () => {
    const held = card("a", { status: "DND", updatedAt: LATER });
    const next = applyCardList([held], [card("a", { status: "BUSY" })]);
    expect(next[0]).toBe(held);
  });
});

describe("presenceStreamReducer", () => {
  const ready: PresenceStreamState = { cards: [card("a")], status: "ready", connected: true };

  it("starts loading and not flagged as disconnected", () => {
    expect(initialPresenceStreamState).toEqual({ cards: [], status: "loading", connected: true });
  });

  it("loaded → ready with cards", () => {
    const s = presenceStreamReducer(initialPresenceStreamState, { type: "loaded", cards: [card("a")] });
    expect(s).toMatchObject({ status: "ready", cards: [card("a")] });
  });

  it("loadFailed → error while loading, but keeps a board already shown", () => {
    expect(presenceStreamReducer(initialPresenceStreamState, { type: "loadFailed" }).status).toBe("error");
    expect(presenceStreamReducer(ready, { type: "loadFailed" })).toBe(ready);
  });

  it("reload → loading", () => {
    const error = { ...ready, status: "error" as const };
    expect(presenceStreamReducer(error, { type: "reload" }).status).toBe("loading");
  });

  it("snapshot → ready, connected, list replaced", () => {
    const s = presenceStreamReducer(
      { cards: [], status: "error", connected: false },
      { type: "event", event: { type: "snapshot", cards: [card("b")] } },
    );
    expect(s).toEqual({ cards: [card("b")], status: "ready", connected: true });
  });

  it("update → card replaced", () => {
    const s = presenceStreamReducer(ready, {
      type: "event",
      event: { type: "update", card: card("a", { status: "BUSY", updatedAt: LATER }) },
    });
    expect(s.cards[0]!.status).toBe("BUSY");
  });

  it("meeting → state unchanged (the hook notifies the meeting views instead)", () => {
    expect(presenceStreamReducer(ready, { type: "event", event: { type: "meeting", targetId: "a" } })).toBe(ready);
  });

  it("disconnected / connected toggle the flag", () => {
    const down = presenceStreamReducer(ready, { type: "disconnected" });
    expect(down.connected).toBe(false);
    expect(presenceStreamReducer(down, { type: "disconnected" })).toBe(down);
    expect(presenceStreamReducer(down, { type: "connected" }).connected).toBe(true);
  });
});

describe("parsePresenceEvent", () => {
  it("parses snapshot and update payloads", () => {
    expect(parsePresenceEvent(JSON.stringify({ type: "snapshot", cards: [] }))).toEqual({ type: "snapshot", cards: [] });
    expect(parsePresenceEvent(JSON.stringify({ type: "update", card: card("a") }))?.type).toBe("update");
  });

  it("parses a meeting payload, keeping only type + targetId", () => {
    expect(parsePresenceEvent(JSON.stringify({ type: "meeting", targetId: "boss", extra: 1 }))).toEqual({
      type: "meeting",
      targetId: "boss",
    });
    expect(parsePresenceEvent(JSON.stringify({ type: "meeting" }))).toBeNull();
  });

  it("returns null for junk", () => {
    expect(parsePresenceEvent("not json")).toBeNull();
    expect(parsePresenceEvent("{}")).toBeNull();
    expect(parsePresenceEvent("null")).toBeNull();
    expect(parsePresenceEvent(JSON.stringify({ type: "update" }))).toBeNull();
  });
});

describe("bumpsMeetingVersion", () => {
  it("fires on every meeting event and on a reconnect snapshot only", () => {
    expect(bumpsMeetingVersion({ type: "meeting", targetId: "a" }, false)).toBe(true);
    expect(bumpsMeetingVersion({ type: "snapshot", cards: [] }, false)).toBe(false);
    expect(bumpsMeetingVersion({ type: "snapshot", cards: [] }, true)).toBe(true);
    expect(bumpsMeetingVersion({ type: "update", card: card("a") }, true)).toBe(false);
  });
});
