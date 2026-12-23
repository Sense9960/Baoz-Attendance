// Pure helpers for "Xin gặp" (no React, no browser APIs).
import {
  MEETING_REASON_MAX_LENGTH,
  type MeetingQueueItem,
  type MyMeetingRequest,
  type PresenceCard,
} from "@/lib/presence-contract";
import { COMMON_TEXT, MEETING_TEXT, WATCH_TEXT } from "@/lib/ui-text";
import type { PushHint, PushSetupResult } from "./watch-logic";

// The viewer's own card never gets the button. A hidden card only keeps it for someone who
// already has a request there (see the place, cancel); it cannot start a NEW one.
export function canShowMeetingButton(
  card: Pick<PresenceCard, "userId" | "status" | "hidden">,
  viewerId?: string | null,
  hasRequest = false,
): boolean {
  if (card.userId === viewerId) return false;
  return hasRequest || (!card.hidden && card.status !== null);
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

// Puts `row` in place of the one for the same target, oldest request first.
export function replaceRequest(requests: readonly MyMeetingRequest[], row: MyMeetingRequest): MyMeetingRequest[] {
  return [...removeRequest(requests, row.targetId), row].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// Optimistic: while waiting, only the reason changes (place is kept). With no row, or one that
// already has an outcome, this is a NEW request at the end of the queue (unknown real position).
export function upsertRequest(
  requests: readonly MyMeetingRequest[],
  targetId: string,
  reason: string | null,
  nowIso: string,
): MyMeetingRequest[] {
  if (requests.some((r) => r.targetId === targetId && r.outcome === null)) {
    return requests.map((r) => (r.targetId === targetId ? { ...r, reason } : r));
  }
  return [
    ...removeRequest(requests, targetId),
    { targetId, position: 0, reason, reply: null, outcome: null, createdAt: nowIso },
  ];
}

export function removeRequest(requests: readonly MyMeetingRequest[], targetId: string): MyMeetingRequest[] {
  return requests.filter((r) => r.targetId !== targetId);
}

// Only for waiting requests (check `outcome` first): position 0 = optimistic placeholder.
export function displayPosition(request: Pick<MyMeetingRequest, "position">): number | null {
  return request.position >= 1 ? request.position : null;
}

export function removeQueueItem(items: readonly MeetingQueueItem[], id: string): MeetingQueueItem[] {
  return items.filter((i) => i.id !== id);
}

// Browser tab title: "(2) Office Status" while people are waiting.
export function queueTabTitle(count: number, baseTitle: string): string {
  return count > 0 ? `(${count}) ${baseTitle}` : baseTitle;
}

// Note shown under a waiting request when this device will not be notified of the answer.
export function meetingPushHint(result: PushSetupResult): PushHint {
  switch (result) {
    case "denied":
      return { message: MEETING_TEXT.requesterPushDenied, showInstallLink: false };
    case "unsupported":
      return { message: WATCH_TEXT.installHint, showInstallLink: true };
    case "not-configured":
      return { message: MEETING_TEXT.pushNotConfigured, showInstallLink: false };
    case "failed":
      return { message: MEETING_TEXT.pushFailed, showInstallLink: false };
    case "subscribed":
      return null;
  }
}

export function meetingErrorMessage(status: number | undefined): string {
  if (status === 0) return COMMON_TEXT.offline;
  return status === 404 || status === 400 ? MEETING_TEXT.notFound : MEETING_TEXT.error;
}
