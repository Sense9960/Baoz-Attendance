"use client";

import { useEffect } from "react";

// Registers /sw.js in production only (avoids stale workers during dev).
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Registration failure is non-fatal: the app works without it.
    });
  }, []);
  return null;
}
