"use client";

// Realtime board data: GET /api/presence once, then SSE /api/presence/stream
// (`snapshot` on open, `update` per change). EventSource reconnects by itself; when the
// browser gives up (e.g. a non-200 answer) we reopen it after a delay. When the tab
// becomes visible again the list is refetched, in case events were missed while asleep.
import { useCallback, useEffect, useReducer, useRef } from "react";
import type { PresenceCard } from "@/lib/presence-contract";
import { apiJson } from "./api-client";
import {
  initialPresenceStreamState,
  parsePresenceEvent,
  presenceStreamReducer,
  type PresenceStreamStatus,
} from "./presence-stream-state";

const STREAM_URL = "/api/presence/stream";
const LIST_URL = "/api/presence";
const REOPEN_DELAY_MS = 5_000;

export type UsePresenceStream = {
  cards: PresenceCard[];
  status: PresenceStreamStatus;
  connected: boolean;
  reload: () => void;
};

export function usePresenceStream(): UsePresenceStream {
  const [state, dispatch] = useReducer(presenceStreamReducer, initialPresenceStreamState);
  const mounted = useRef(true);

  const fetchCards = useCallback(async () => {
    try {
      const cards = await apiJson<PresenceCard[]>(LIST_URL);
      if (mounted.current) dispatch({ type: "loaded", cards });
    } catch {
      if (mounted.current) dispatch({ type: "loadFailed" });
    }
  }, []);

  const reload = useCallback(() => {
    dispatch({ type: "reload" });
    void fetchCards();
  }, [fetchCards]);

  useEffect(() => {
    mounted.current = true;
    let source: EventSource | null = null;
    let reopenTimer: ReturnType<typeof setTimeout> | undefined;

    const onMessage = (e: MessageEvent<string>) => {
      const event = parsePresenceEvent(e.data);
      if (event) dispatch({ type: "event", event });
    };

    const open = () => {
      clearTimeout(reopenTimer);
      source?.close();
      const es = new EventSource(STREAM_URL);
      source = es;
      es.onopen = () => dispatch({ type: "connected" });
      es.onerror = () => {
        dispatch({ type: "disconnected" });
        // CONNECTING = the browser retries itself; CLOSED = it gave up, so we retry.
        if (es.readyState === EventSource.CLOSED) {
          clearTimeout(reopenTimer);
          reopenTimer = setTimeout(open, REOPEN_DELAY_MS);
        }
      };
      es.addEventListener("snapshot", onMessage);
      es.addEventListener("update", onMessage);
    };

    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      void fetchCards();
      if (!source || source.readyState === EventSource.CLOSED) open();
    };

    void fetchCards();
    open();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimeout(reopenTimer);
      source?.close();
    };
  }, [fetchCards]);

  return { cards: state.cards, status: state.status, connected: state.connected, reload };
}
