// Web Push (VAPID) for "Báo khi rảnh" and "Xin gặp" invites. Server-only.
// VAPID keys come from env and are read lazily; when they are missing or invalid,
// push is a no-op (one warning, never throws) so the rest of the app keeps working.
// Privacy: never log endpoints, user ids, names or payloads — only status codes.
// Named imports: web-push 4 is ESM only and has no default export.
import { sendNotification, setVapidDetails } from "web-push";
import { db } from "@/lib/db";
import type { PushPayload, pushSubscriptionSchema } from "@/lib/presence-contract";
import type { z } from "zod";

// Vietnamese text of the Web Push notifications (server-side, so not in ui-text.ts).
// "Báo khi rảnh" never includes the note: a hidden target's notification says only "đang rảnh".
// "Xin gặp" invite never includes the request's reason.
export const PUSH_TEXT = {
  availableTitle: (name: string) => `${name} đang rảnh`,
  availableBody: "Bấm để xem trạng thái",
  meetingInviteTitle: (name: string) => `${name} mời bạn vào`,
  meetingInviteBody: (name: string) => `Đến lượt bạn gặp ${name}`,
  // The boss's lock screen may be visible to others: the name only, never the reason.
  meetingRequestTitle: (name: string) => `${name} xin gặp`,
  meetingRequestBody: "Bấm để xem hàng chờ",
  meetingReplyTitle: (name: string) => `${name} đã trả lời yêu cầu gặp`,
  url: "/",
} as const;

// One tag per subject, so two people asking to meet stay two notifications, while an invite
// replaces the earlier quick reply of the same boss.
export const PUSH_TAG = {
  available: (bossId: string) => `available:${bossId}`,
  meetingRequest: (requesterId: string) => `meeting-request:${requesterId}`,
  meetingAnswer: (bossId: string) => `meeting-answer:${bossId}`,
} as const;

// Short TTL: "đang rảnh" is stale after an hour, so the push service may drop it.
export const PUSH_TTL_SECONDS = 60 * 60;

type VapidConfig = { publicKey: string; privateKey: string; subject: string };

// Cache keyed by the env values, so a changed env (tests, restart) is re-read.
let cached: { key: string; config: VapidConfig | null } | null = null;
let warned = false;

function warnOnce(message: string): void {
  if (warned) return;
  warned = true;
  console.warn(message);
}

function loadConfig(): VapidConfig | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() ?? "";
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() ?? "";
  const subject = process.env.VAPID_SUBJECT?.trim() ?? "";
  const key = `${publicKey}\n${privateKey}\n${subject}`;
  if (cached?.key === key) return cached.config;

  let config: VapidConfig | null = null;
  if (!publicKey || !privateKey || !subject) {
    warnOnce("Web Push disabled: set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT");
  } else {
    try {
      // Validates the key format and the subject (mailto: or https:).
      setVapidDetails(subject, publicKey, privateKey);
      config = { publicKey, privateKey, subject };
    } catch {
      warnOnce("Web Push disabled: VAPID keys or subject are invalid");
    }
  }
  cached = { key, config };
  return config;
}

// For tests: forget the cached config and the "warned" flag.
export function resetPushConfigForTests(): void {
  cached = null;
  warned = false;
}

export function isPushConfigured(): boolean {
  return loadConfig() !== null;
}

// Public key for the browser's pushManager.subscribe(); null when push is disabled.
export function getVapidPublicKey(): string | null {
  return loadConfig()?.publicKey ?? null;
}

export type PushSubscriptionData = z.output<typeof pushSubscriptionSchema>;

// Upsert by endpoint: an endpoint re-registered by another user (shared device,
// re-login) moves to that user, so the previous user stops receiving it.
export async function saveSubscription(userId: string, input: PushSubscriptionData): Promise<void> {
  const data = { userId, p256dh: input.keys.p256dh, auth: input.keys.auth };
  await db.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: { endpoint: input.endpoint, ...data },
    update: data,
  });
}

// Deletes the caller's own subscription; someone else's endpoint is left alone. Idempotent.
export async function deleteSubscription(userId: string, endpoint: string): Promise<void> {
  await db.pushSubscription.deleteMany({ where: { endpoint, userId } });
}

export type PushSendResult = { sent: number; removed: number; failed: number };

function statusCodeOf(err: unknown): number | null {
  if (typeof err === "object" && err !== null && "statusCode" in err) {
    const code = (err as { statusCode: unknown }).statusCode;
    if (typeof code === "number") return code;
  }
  return null;
}

// Sends `payload` to every PushSubscription of `userIds`, in parallel. A 404/410 means
// the browser dropped the subscription, so it is deleted. Locked users are skipped even if
// removing their subscriptions failed (D1 has no transactions). Never throws on send errors.
export async function sendPushToUsers(userIds: readonly string[], payload: PushPayload): Promise<PushSendResult> {
  const result: PushSendResult = { sent: 0, removed: 0, failed: 0 };
  if (userIds.length === 0) return result;
  const config = loadConfig();
  if (!config) return result;

  const subs = await db.pushSubscription.findMany({
    where: { userId: { in: [...userIds] }, user: { active: true } },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  const body = JSON.stringify(payload);

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, body, {
          TTL: PUSH_TTL_SECONDS,
          urgency: "high",
          vapidDetails: config,
        });
        result.sent++;
      } catch (err) {
        const code = statusCodeOf(err);
        if (code === 404 || code === 410) {
          try {
            await db.pushSubscription.deleteMany({ where: { id: sub.id } });
            result.removed++;
          } catch (dbErr) {
            result.failed++;
            console.error("Push subscription cleanup failed", dbErr instanceof Error ? dbErr.message : dbErr);
          }
          return;
        }
        result.failed++;
        console.error(`Web push failed (status ${code ?? "none"})`);
      }
    }),
  );
  return result;
}
