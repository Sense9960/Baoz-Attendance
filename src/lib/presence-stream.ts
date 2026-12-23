// Server-Sent Events stream behind GET /api/presence/stream.
// Sends `snapshot` on open and when the board's people change, `update` per bus change
// (card built for THIS viewer, so hidden masking stays per-viewer), `meeting` when a "Xin gặp" queue this viewer is part
// of changed (only `targetId`, never names or reasons), and `ping` to keep proxies/tunnels
// from cutting it. Privacy: never log card contents, queues or who is connected.
import { onBoardChange, onMeetingChange, onPresenceChange, onSessionRevoked } from "@/lib/bus";
import { HttpError } from "@/lib/http";
import { getPresenceCard, getPresenceList } from "@/lib/presence";
import type { PresenceEvent } from "@/lib/presence-contract";

export const PING_INTERVAL_MS = 25_000;
export const RETRY_MS = 3_000;

export const SSE_HEADERS: Record<string, string> = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

// One SSE message; `data` is JSON on a single line (JSON.stringify never emits raw newlines).
export function formatSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function formatPresenceEvent(event: PresenceEvent): string {
  return formatSseEvent(event.type, event);
}

type StreamOptions = {
  viewerId: string;
  signal?: AbortSignal;
  pingMs?: number;
};

export function createPresenceStream({
  viewerId,
  signal,
  pingMs = PING_INTERVAL_MS,
}: StreamOptions): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let cleanup: () => void = () => {};

  return new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      // Every message goes through one promise chain so updates reach the client in
      // bus order, and none is lost between the snapshot query and the first update.
      let queue: Promise<void> = Promise.resolve();

      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup(); // client already gone
        }
      };

      const schedule = (task: () => Promise<string | null>) => {
        queue = queue
          .then(async () => {
            if (closed) return;
            const chunk = await task();
            if (chunk) send(chunk);
          })
          .catch((err) => {
            console.error("Presence stream task failed", err instanceof Error ? err.message : err);
          });
      };

      const unsubscribe = onPresenceChange(({ userId, showStatus }) => {
        if (!showStatus) return; // not on the board
        schedule(async () => {
          try {
            const card = await getPresenceCard(userId, viewerId);
            return formatPresenceEvent({ type: "update", card });
          } catch (err) {
            if (err instanceof HttpError && err.status === 404) return null; // user deleted
            throw err;
          }
        });
      });

      const unsubscribeMeeting = onMeetingChange(({ targetId, userIds }) => {
        if (!userIds.includes(viewerId)) return; // not this viewer's business
        schedule(async () => formatPresenceEvent({ type: "meeting", targetId }));
      });

      // `cleanup` is assigned below; events only fire later. Reconnecting then gets a 401.
      const unsubscribeRevoked = onSessionRevoked(({ userId }) => {
        if (userId === viewerId) cleanup();
      });

      const unsubscribeBoard = onBoardChange(() => {
        schedule(async () => formatPresenceEvent({ type: "snapshot", cards: await getPresenceList(viewerId) }));
      });

      const ping = setInterval(() => send(formatSseEvent("ping", {})), pingMs);

      const onAbort = () => cleanup();

      cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        unsubscribeMeeting();
        unsubscribeRevoked();
        unsubscribeBoard();
        clearInterval(ping);
        signal?.removeEventListener("abort", onAbort);
        try {
          controller.close();
        } catch {
          // already closed or cancelled
        }
      };

      if (signal?.aborted) {
        cleanup();
        return;
      }
      signal?.addEventListener("abort", onAbort);

      send(`retry: ${RETRY_MS}\n\n`);
      schedule(async () => {
        try {
          return formatPresenceEvent({ type: "snapshot", cards: await getPresenceList(viewerId) });
        } catch (err) {
          // Without a snapshot the client is out of sync: close so EventSource reconnects.
          console.error("Presence stream snapshot failed", err instanceof Error ? err.message : err);
          cleanup();
          return null;
        }
      });
    },
    cancel() {
      cleanup();
    },
  });
}
