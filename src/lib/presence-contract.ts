// Shared contract between the backend (lib/presence.ts + /api/presence*) and the UI
// (app/page.tsx, app/me, components). Both sides import ONLY from this file, so they
// can be built in parallel. Changing anything here = tell the other side.
// Client-safe: no Prisma runtime, no server imports.
import type { Status } from "@prisma/client";
import { z } from "zod";

export type { Status };

export const STATUS_VALUES = ["AVAILABLE", "BUSY", "DND", "AWAY", "OFF"] as const satisfies readonly Status[];

export const NOTE_MAX_LENGTH = 80;

// Duration chips on /me: "Không hẹn giờ" = send neither `minutes` nor `until`.
export const DURATION_MINUTES = [15, 30, 60] as const;

// Body of PUT /api/presence/me and PUT /api/presence/[userId].
// `minutes` and `until` are mutually exclusive; omit both for "no timer".
// `note`: empty/whitespace string clears the note.
export const presenceUpdateSchema = z
  .object({
    status: z.enum(STATUS_VALUES),
    note: z
      .string()
      .trim()
      .max(NOTE_MAX_LENGTH)
      .transform((v) => (v === "" ? null : v))
      .nullish(),
    minutes: z.number().int().min(1).max(24 * 60).optional(),
    until: z.iso.datetime({ offset: true }).optional(),
    hidden: z.boolean().optional(),
  })
  .refine((b) => !(b.minutes !== undefined && b.until !== undefined), {
    message: "Chỉ chọn một trong minutes hoặc until",
    path: ["until"],
  });

export type PresenceUpdateInput = z.input<typeof presenceUpdateSchema>;
export type PresenceUpdate = z.output<typeof presenceUpdateSchema>;

// One card on the board. Item of GET /api/presence (JSON array).
// When `hidden` is true and the viewer is not the card owner, `status`, `note`
// and `until` are null (filtered on the server, never sent to the client).
// Dates are ISO strings in UTC; the UI formats them in Asia/Ho_Chi_Minh.
export type PresenceCard = {
  userId: string;
  name: string;
  title: string | null;
  status: Status | null;
  note: string | null;
  until: string | null;
  hidden: boolean;
  updatedAt: string;
  watching: boolean; // the viewer has an active "Báo khi rảnh" on this person
  isBoss: boolean; // role BOSS: the only cards a SECRETARY may change (step 14)
};

// GET /api/presence/me (BOSS, ADMIN) and the response of PUT /api/presence/me.
// Always the full, unfiltered status of the signed-in user.
export type MyPresence = PresenceCard & {
  watcherCount: number; // how many people wait for "Báo khi rảnh" (count only, no names)
};

// Error body of every /api route (see lib/http.ts errorResponse()).
export type ApiError = { error: string; issues?: unknown[] };

// SSE events of GET /api/presence/stream (step 6). Event name = `type`.
// `meeting` (step 11): the "Xin gặp" queue of `targetId` changed. Sent only to the target
// and to people who have (or just had) a request in that queue; refetch GET /api/meeting
// (requester) or GET /api/meeting/queue (target). Carries no names.
export type PresenceEvent =
  | { type: "snapshot"; cards: PresenceCard[] }
  | { type: "update"; card: PresenceCard }
  | { type: "meeting"; targetId: string };

// ---- Step 9: "Báo khi rảnh" (watch) + Web Push ----

// GET /api/watch → the targets the signed-in user is waiting on.
export type WatchList = { targetIds: string[] };

// POST /api/watch/[targetId] (subscribe) and DELETE /api/watch/[targetId] (cancel).
// POST errors: 400 watching yourself, 404 unknown target / not on the board,
// 409 target is already AVAILABLE (the UI hides the button then). DELETE is idempotent.
export type WatchResult = { targetId: string; watching: boolean };

// GET /api/push/public-key. `publicKey` is null when VAPID keys are not configured
// (the UI then still registers the watch, just without a notification).
export type PushPublicKey = { publicKey: string | null };

// POST /api/push/subscribe body = PushSubscription.toJSON() from the browser
// (upsert by endpoint). DELETE /api/push/subscribe body = { endpoint }.
export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(2048),
  expirationTime: z.number().nullish(),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  }),
});
export type PushSubscriptionInput = z.input<typeof pushSubscriptionSchema>;

export const pushUnsubscribeSchema = z.object({ endpoint: z.url().max(2048) });

// Payload of every Web Push message; public/sw.js reads these fields.
// `tag`: a new notification replaces the one on screen with the same tag. Ids only, never
// a name, reason or note.
export type PushPayload = { title: string; body: string; url: string; tag: string };

// ---- Step 11: "Xin gặp" queue (approved by the user on 2026-12-21) ----
// One pending request per (requester, target); deleted when the target invites or
// dismisses it, or the requester cancels. No history is kept.

export const MEETING_REASON_MAX_LENGTH = 120;

// Body of POST /api/meeting/[targetId]. Empty/whitespace reason = no reason.
// POSTing again only updates the reason; the place in the queue is kept.
export const meetingRequestSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(MEETING_REASON_MAX_LENGTH)
    .transform((v) => (v === "" ? null : v))
    .nullish(),
});
export type MeetingRequestInput = z.input<typeof meetingRequestSchema>;

// One of the signed-in user's own requests. `position` is 1-based (1 = next), or 0 once it
// has an `outcome` (see step 16).
// GET /api/meeting → MyMeetingRequests; POST /api/meeting/[targetId] → MyMeetingRequest.
// POST errors: 400 requesting yourself, 404 unknown target / not on the board.
export type MyMeetingRequest = {
  targetId: string;
  position: number;
  reason: string | null;
  reply: string | null; // step 13: the target's latest quick reply ("10 phút nữa")
  outcome: "invited" | "dismissed" | null; // step 16: null = still waiting
  createdAt: string;
};
export type MyMeetingRequests = { requests: MyMeetingRequest[] };

// DELETE /api/meeting/[targetId] (requester cancels, or acknowledges an outcome; idempotent).
export type MeetingCancelResult = { targetId: string; requested: false };

// The signed-in BOSS/ADMIN's own queue, oldest request first.
// GET /api/meeting/queue → MeetingQueue.
// POST /api/meeting/queue/[requestId]/invite → sends Web Push "… mời bạn vào" to the
//   requester, takes the request off the queue, returns the new MeetingQueue.
// DELETE /api/meeting/queue/[requestId] → dismisses (no push), returns the new MeetingQueue.
// Both 404 when the request does not exist or is not in the caller's queue.
export type MeetingQueueItem = {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterTitle: string | null;
  reason: string | null;
  reply: string | null; // step 13
  createdAt: string;
};
export type MeetingQueue = { items: MeetingQueueItem[] };

// ---- Step 13: quick reply to a "Xin gặp" request ----
// POST /api/meeting/queue/[requestId]/reply body meetingReplySchema → MeetingQueue.
// The request keeps its place; the reply replaces the previous one, reaches the requester
// over SSE (`meeting`) and as a Web Push. 404 like invite. The UI offers MEETING_REPLY_PRESETS.
// A NEW request also pushes "<Tên> xin gặp" to the target (never the reason), except while
// the target is on "Không làm phiền"; the target must have enabled push on their device.
export const MEETING_REPLY_MAX_LENGTH = 80;
export const MEETING_REPLY_PRESETS = ["10 phút nữa", "30 phút nữa", "Chiều nay", "Ngày mai"] as const;
export const meetingReplySchema = z.object({
  reply: z.string().trim().min(1).max(MEETING_REPLY_MAX_LENGTH),
});
export type MeetingReplyInput = z.input<typeof meetingReplySchema>;

// ---- Step 16: the requester sees the outcome ----
// Inviting / dismissing takes the request off the boss's queue but keeps it for the requester
// with `outcome` set and `position` 0, for MEETING_OUTCOME_TTL_MS at most (then it is deleted;
// no history). The requester learns it over SSE (`meeting`); only an invite sends a push.
// "Đã hiểu" = DELETE /api/meeting/[targetId]. POST again while an outcome is shown starts a
// NEW request: new createdAt, last in the queue, reply and outcome null, the boss is notified.
export const MEETING_OUTCOME_TTL_MS = 2 * 60 * 60_000;

// ---- Step 14: SECRETARY role ----
// PUT /api/presence/[userId] is open to ADMIN (anyone) and SECRETARY (only a BOSS on the
// board, else 404). Body presenceUpdateSchema, returns the target's PresenceCard as the
// caller sees it (masked while hidden). A SECRETARY may not send `hidden` (403): only the
// boss decides that. Omitting the timer clears it, as with PUT /me, but a SECRETARY omitting
// `note` keeps the boss's note (it may be masked, so they would delete it unseen); null clears.
// Show the buttons only on cards with `isBoss`.
// The boss's own open screens receive the change as a normal SSE `update` of their card.
