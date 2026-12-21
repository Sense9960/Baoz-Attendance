"use client";

import { useEffect, useRef } from "react";

// SSE PLUG POINT: when usePresenceStream receives `{ type: "meeting" }`, call
// `notifyMeetingChanged()`. Every mounted useMeetingRequests / useMeetingQueue refetches.
export const MEETING_REFRESH_EVENT = "office-status:meeting-refresh";

export function notifyMeetingChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(MEETING_REFRESH_EVENT));
}

const POLL_MS = 20_000;

// Runs `refetch` on mount, when the tab becomes visible/focused, every ~20s while visible,
// and on MEETING_REFRESH_EVENT (the SSE plug).
export function useMeetingRefetch(refetch: () => Promise<void> | void): void {
  const ref = useRef(refetch);
  useEffect(() => {
    ref.current = refetch;
  });

  useEffect(() => {
    const run = () => void ref.current();
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    run();
    const timer = window.setInterval(onVisible, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", run);
    window.addEventListener(MEETING_REFRESH_EVENT, run);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", run);
      window.removeEventListener(MEETING_REFRESH_EVENT, run);
    };
  }, []);
}
