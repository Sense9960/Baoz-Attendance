// Browser-side Web Push helper ("Báo khi rảnh", "Xin gặp"). Talks only to /api/push/*.
// Call from a click handler: Notification.requestPermission() needs a user gesture.
import type { PushPublicKey } from "@/lib/presence-contract";
import { apiJson } from "./api-client";
import { type PushSetupResult, urlBase64ToUint8Array } from "./watch-logic";

export type { PushSetupResult };

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function ensurePushSubscription(): Promise<PushSetupResult> {
  if (!isPushSupported()) return "unsupported";
  try {
    if (Notification.permission === "denied") return "denied";
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return "denied";
    }

    const { publicKey } = await apiJson<PushPublicKey>("/api/push/public-key");
    if (!publicKey) return "not-configured";

    // Checked after the permission prompt so the prompt stays inside the click. With no
    // worker (dev server never registers one) `serviceWorker.ready` would never resolve.
    if (!(await navigator.serviceWorker.getRegistration())) {
      if (process.env.NODE_ENV !== "production") return "failed";
      // Registration may still be in flight right after page load; registering again is a no-op.
      await navigator.serviceWorker.register("/sw.js");
    }
    const registration = await navigator.serviceWorker.ready;
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }));

    await apiJson("/api/push/subscribe", { method: "POST", body: JSON.stringify(subscription.toJSON()) });
    return "subscribed";
  } catch {
    return "failed";
  }
}
