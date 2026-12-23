// Pure helpers for "Xin gặp" (no React, no browser APIs).
import {
  MEETING_REASON_MAX_LENGTH,
  type MeetingQueueItem,
  type MyMeetingRequest,
  type PresenceCard,
} from "@/lib/presence-contract";
import { MEETING_TEXT } from "@/lib/ui-text";

// Hidden cards and the viewer's own card never get the button.
export function canShowMeetingButton(
  card: Pick<PresenceCard, "userId" | "status" | "hidden">,
  viewerId?: string | null,
): boolean {
  if (card.hidden || card.status === null) return false;
  return card.userId !== viewerId;
}

export function positionLabel(position: number): string {
  return MEETING_TEXT.position(Math.max(1, Math.floor(position)));
}

// "vừa xin" / "5 phút" / "1 giờ 5 phút". Never negative (clock skew).
export function formatWait(createdAtIso: string, now: Date): string {
  const created = Date.parse(createdAtIso);
  if (Number.isNaN(created)) return "";
  const minutes = Math.max(0, Math.floor((now.getTime() - created) / 60000));
  if (minutes < 1) return MEETING_TEXT.justNow;
  if (minutes < 60) return MEETING_TEXT.minutes(minutes);
  return MEETING_TEXT.hours(Math.floor(minutes / 60), minutes % 60);
}

export function reasonCounter(reason: string): string {
  return `${reason.length}/${MEETING_REASON_MAX_LENGTH}`;
}

export function isReasonTooLong(reason: string): boolean {
  return reason.length > MEETING_REASON_MAX_LENGTH;
}

export function requestForTarget(
  requests: readonly MyMeetingRequest[],
  targetId: string,
): MyMeetingRequest | undefined {
  return requests.find((r) => r.targetId === targetId);
}

// Optimistic: insert a new request at the end of the queue (unknown real position),
// or only change the reason when one already exists (position is kept).
export function upsertRequest(
  requests: readonly MyMeetingRequest[],
  targetId: string,
  reason: string | null,
  nowIso: string,
): MyMeetingRequest[] {
  if (requests.some((r) => r.targetId === targetId)) {
    return requests.map((r) => (r.targetId === targetId ? { ...r, reason } : r));
  }
  return [...requests, { targetId, position: 0, reason, reply: null, outcome: null, createdAt: nowIso }];
}

export function removeRequest(requests: readonly MyMeetingRequest[], targetId: string): MyMeetingRequest[] {
  return requests.filter((r) => r.targetId !== targetId);
}

// position 0 = optimistic placeholder until the server answers.
export function displayPosition(request: Pick<MyMeetingRequest, "position">): number | null {
  return request.position >= 1 ? request.position : null;
}

export function removeQueueItem(items: readonly MeetingQueueItem[], id: string): MeetingQueueItem[] {
  return items.filter((i) => i.id !== id);
}

export function meetingErrorMessage(status: number | undefined): string {
  return status === 404 || status === 400 ? MEETING_TEXT.notFound : MEETING_TEXT.error;
}
