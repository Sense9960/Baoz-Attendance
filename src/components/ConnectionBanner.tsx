"use client";

import { useSyncExternalStore } from "react";
import { BOARD_TEXT, COMMON_TEXT } from "@/lib/ui-text";
import { reserveTopSpace } from "./reserve-top-space";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

// Fixed to the top so it is seen wherever the page is scrolled; the page moves down to make room.
export function ConnectionBanner({ connected }: { connected: boolean }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online && connected) return null;
  return (
    <p
      ref={reserveTopSpace}
      role="status"
      className="fixed inset-x-0 top-0 z-50 bg-destructive px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 text-center text-sm font-medium text-white"
    >
      {online ? BOARD_TEXT.reconnecting : COMMON_TEXT.offline}
    </p>
  );
}
