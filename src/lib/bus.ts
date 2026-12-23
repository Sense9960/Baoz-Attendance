// In-process event bus for presence and "Xin gặp" queue changes (one Node server is enough for the MVP).
// Singleton on globalThis so dev hot-reload keeps one emitter shared by every module copy.
// The payload carries only ids/flags, never a card: each SSE connection builds its own
// card per viewer with getPresenceCard(), so hidden masking stays per-viewer on the server.
import { EventEmitter } from "node:events";

export type PresenceChangedEvent = {
  userId: string;
  showStatus: boolean; // false = not on the board; streams skip it
};

export type PresenceChangeListener = (event: PresenceChangedEvent) => void | Promise<void>;

const PRESENCE_CHANGED = "presence:changed";
const MEETING_CHANGED = "meeting:changed";

// The "Xin gặp" queue of `targetId` changed. `userIds` = who may hear about it (the
// target + everyone who has or just had a request in that queue). Ids only: no names,
// no reasons, and streams never forward `userIds` to the client.
export type MeetingChangedEvent = {
  targetId: string;
  userIds: string[];
};

export type MeetingChangeListener = (event: MeetingChangedEvent) => void | Promise<void>;

const SESSION_REVOKED = "session:revoked";
const BOARD_CHANGED = "board:changed";

// Every session of `userId` was revoked (locked, password changed): close their streams.
export type SessionRevokedEvent = { userId: string };

// One listener per open SSE connection; well above the size of one office.
export const MAX_BUS_LISTENERS = 1000;

const globalForBus = globalThis as unknown as { presenceBus?: EventEmitter };

function createBus(): EventEmitter {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(MAX_BUS_LISTENERS);
  return emitter;
}

export const bus: EventEmitter = (globalForBus.presenceBus ??= createBus());

export function publishPresenceChange(event: PresenceChangedEvent): void {
  bus.emit(PRESENCE_CHANGED, event);
}

// Subscribes `listener`; returns an idempotent unsubscribe. A listener that throws or
// rejects is isolated (logged, no payload) so it never breaks setPresence() or other listeners.
export function onPresenceChange(listener: PresenceChangeListener): () => void {
  return subscribe(PRESENCE_CHANGED, listener);
}

export function presenceListenerCount(): number {
  return bus.listenerCount(PRESENCE_CHANGED);
}

export function publishMeetingChange(event: MeetingChangedEvent): void {
  bus.emit(MEETING_CHANGED, event);
}

export function publishSessionRevoked(event: SessionRevokedEvent): void {
  bus.emit(SESSION_REVOKED, event);
}

export function onSessionRevoked(listener: (event: SessionRevokedEvent) => void | Promise<void>): () => void {
  return subscribe(SESSION_REVOKED, listener);
}

// Who is on the board, or their name/title, changed: streams resend the whole snapshot.
// The event carries nothing; it is an object so that streams can share work per event.
export type BoardChangeEvent = Record<string, never>;

export function publishBoardChange(): void {
  bus.emit(BOARD_CHANGED, {} satisfies BoardChangeEvent);
}

export function onBoardChange(listener: (event: BoardChangeEvent) => void | Promise<void>): () => void {
  return subscribe(BOARD_CHANGED, listener);
}

// Same isolation and idempotent unsubscribe as onPresenceChange().
export function onMeetingChange(listener: MeetingChangeListener): () => void {
  return subscribe(MEETING_CHANGED, listener);
}

export function meetingListenerCount(): number {
  return bus.listenerCount(MEETING_CHANGED);
}

function subscribe<E>(eventName: string, listener: (event: E) => void | Promise<void>): () => void {
  const wrapped = (event: E) => {
    try {
      const result = listener(event);
      if (result instanceof Promise) result.catch(logListenerError);
    } catch (err) {
      logListenerError(err);
    }
  };
  bus.on(eventName, wrapped);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    bus.off(eventName, wrapped);
  };
}

function logListenerError(err: unknown): void {
  console.error("Presence bus listener failed", err instanceof Error ? err.message : err);
}
