// In-process event bus for presence changes (one Node server is enough for the MVP).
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
  const wrapped = (event: PresenceChangedEvent) => {
    try {
      const result = listener(event);
      if (result instanceof Promise) result.catch(logListenerError);
    } catch (err) {
      logListenerError(err);
    }
  };
  bus.on(PRESENCE_CHANGED, wrapped);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    bus.off(PRESENCE_CHANGED, wrapped);
  };
}

export function presenceListenerCount(): number {
  return bus.listenerCount(PRESENCE_CHANGED);
}

function logListenerError(err: unknown): void {
  console.error("Presence bus listener failed", err instanceof Error ? err.message : err);
}
