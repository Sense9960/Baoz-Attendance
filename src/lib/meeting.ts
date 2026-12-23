// "Xin gặp" queue. The MeetingRequest table is the only store: one pending row per
// (requester, target), deleted on invite / dismiss / cancel, no history.
// Queue order = createdAt, tie-break by id. Only the target manages its own queue.
// Privacy: never log reasons, names or who requested whom.
import { STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { createThrottle } from "@/lib/auth/throttle";
import { publishMeetingChange } from "@/lib/bus";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { getPresenceCard } from "@/lib/presence";
import type {
  MeetingCancelResult,
  MeetingQueue,
  meetingRequestSchema,
  MyMeetingRequest,
  MyMeetingRequests,
} from "@/lib/presence-contract";
import { PUSH_TEXT, sendPushToUsers } from "@/lib/push";
import type { z } from "zod";

export type MeetingRequestData = z.output<typeof meetingRequestSchema>;

type QueueRow = { id: string; createdAt: Date };

// 1-based place of `row` in the queue of `targetId` (1 = next).
async function positionOf(targetId: string, row: QueueRow): Promise<number> {
  const earlier = await db.meetingRequest.count({
    where: {
      targetId,
      OR: [{ createdAt: { lt: row.createdAt } }, { createdAt: row.createdAt, id: { lt: row.id } }],
    },
  });
  return earlier + 1;
}

function toMyRequest(
  row: QueueRow & { targetId: string; reason: string | null; reply: string | null },
  position: number,
): MyMeetingRequest {
  return {
    targetId: row.targetId,
    position,
    reason: row.reason,
    reply: row.reply,
    createdAt: row.createdAt.toISOString(),
  };
}

// Tells the target and everyone in (or just removed from) the queue that it changed.
// Never throws: the mutation already succeeded, a missed event is healed by the next refetch.
async function announce(targetId: string, extraUserIds: readonly string[], queueRequesterIds?: readonly string[]) {
  try {
    const requesterIds =
      queueRequesterIds ??
      (await db.meetingRequest.findMany({ where: { targetId }, select: { requesterId: true } })).map(
        (r) => r.requesterId,
      );
    const userIds = [...new Set([targetId, ...requesterIds, ...extraUserIds])];
    publishMeetingChange({ targetId, userIds });
  } catch (err) {
    console.error("Meeting change publish failed", err instanceof Error ? err.message : err);
  }
}

// Cancelling and asking again must not ring the target's phone over and over.
const requestPushThrottle = createThrottle({ limit: 1, windowMs: 5 * 60_000 });

// "<Tên> xin gặp" to the target, except while they are on "Không làm phiền". Never throws.
async function notifyTarget(requesterId: string, targetId: string): Promise<void> {
  try {
    const { status } = await getPresenceCard(targetId, targetId); // as the owner: unmasked
    if (status === "DND") return;
    if (!requestPushThrottle.take(`${requesterId}\n${targetId}`)) return;
    const requester = await db.user.findUnique({ where: { id: requesterId }, select: { name: true } });
    await sendPushToUsers([targetId], {
      title: PUSH_TEXT.meetingRequestTitle(requester?.name ?? ""),
      body: PUSH_TEXT.meetingRequestBody,
      url: PUSH_TEXT.url,
    });
  } catch (err) {
    console.error("Meeting request push failed", err instanceof Error ? err.message : err);
  }
}

// 400 requesting yourself, 404 unknown target / not on the board / not a status editor
// (its queue could never be managed). Upsert: asking again only replaces the reason and
// keeps createdAt, so the place in the queue is kept. Only a new request notifies the target.
export async function requestMeeting(
  requesterId: string,
  targetId: string,
  input: MeetingRequestData,
): Promise<MyMeetingRequest> {
  if (requesterId === targetId) throw new HttpError(400, "Không thể tự xin gặp chính mình");

  const target = await db.user.findUnique({ where: { id: targetId }, select: { showStatus: true, role: true } });
  if (!target?.showStatus || !(STATUS_EDITOR_ROLES as readonly string[]).includes(target.role)) {
    throw new HttpError(404, "Không tìm thấy người này");
  }

  const reason = input.reason ?? null;
  const existing = await db.meetingRequest.findFirst({ where: { requesterId, targetId }, select: { id: true } });
  const row = await db.meetingRequest.upsert({
    where: { requesterId_targetId: { requesterId, targetId } },
    create: { requesterId, targetId, reason },
    update: { reason },
    select: { id: true, targetId: true, reason: true, reply: true, createdAt: true },
  });
  const position = await positionOf(targetId, row);
  await announce(targetId, [requesterId]);
  if (!existing) await notifyTarget(requesterId, targetId);
  return toMyRequest(row, position);
}

// Idempotent: cancelling a request that does not exist is fine (no event then).
export async function cancelMeeting(requesterId: string, targetId: string): Promise<MeetingCancelResult> {
  const { count } = await db.meetingRequest.deleteMany({ where: { requesterId, targetId } });
  if (count > 0) await announce(targetId, [requesterId]);
  return { targetId, requested: false };
}

// Account changes (lib/users.ts): removes this user's own requests and/or the whole queue
// waiting for them, and tells everyone affected.
export async function clearMeetingsOf(
  userId: string,
  sides: { asRequester: boolean; asTarget: boolean },
): Promise<void> {
  const OR = [
    ...(sides.asRequester ? [{ requesterId: userId }] : []),
    ...(sides.asTarget ? [{ targetId: userId }] : []),
  ];
  if (OR.length === 0) return;
  const rows = await db.meetingRequest.findMany({ where: { OR }, select: { requesterId: true, targetId: true } });
  if (rows.length === 0) return;
  await db.meetingRequest.deleteMany({ where: { OR } });
  for (const targetId of new Set(rows.map((r) => r.targetId))) {
    await announce(
      targetId,
      rows.filter((r) => r.targetId === targetId).map((r) => r.requesterId),
    );
  }
}

// The caller's own pending requests (oldest first) with their place in each queue.
export async function listMyMeetings(requesterId: string): Promise<MyMeetingRequests> {
  const rows = await db.meetingRequest.findMany({
    where: { requesterId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, targetId: true, reason: true, reply: true, createdAt: true },
  });
  const positions = await Promise.all(rows.map((row) => positionOf(row.targetId, row)));
  return { requests: rows.map((row, i) => toMyRequest(row, positions[i]!)) };
}

// The queue of `targetId`, oldest request first, with requester name/title.
export async function getMeetingQueue(targetId: string): Promise<MeetingQueue> {
  const rows = await db.meetingRequest.findMany({
    where: { targetId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      requesterId: true,
      reason: true,
      reply: true,
      createdAt: true,
      requester: { select: { name: true, title: true } },
    },
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      requesterId: r.requesterId,
      requesterName: r.requester.name,
      requesterTitle: r.requester.title,
      reason: r.reason,
      reply: r.reply,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

// Deletes request `requestId` from the queue of `targetId`. 404 when it is not there
// (unknown, someone else's queue, or already removed by a concurrent call), so only
// one caller ever wins the delete. Returns the requester.
async function takeFromQueue(targetId: string, requestId: string): Promise<string> {
  const row = await db.meetingRequest.findFirst({ where: { id: requestId, targetId }, select: { requesterId: true } });
  if (!row) throw new HttpError(404, "Không tìm thấy yêu cầu này");
  const { count } = await db.meetingRequest.deleteMany({ where: { id: requestId, targetId } });
  if (count === 0) throw new HttpError(404, "Không tìm thấy yêu cầu này");
  return row.requesterId;
}

async function queueAfterRemoval(targetId: string, removedRequesterId: string): Promise<MeetingQueue> {
  const queue = await getMeetingQueue(targetId);
  await announce(
    targetId,
    [removedRequesterId],
    queue.items.map((i) => i.requesterId),
  );
  return queue;
}

// "Mời vào": removes the request and sends a Web Push to the requester (never the reason).
// Push failures are logged only; the invite itself still succeeds.
export async function inviteMeeting(targetId: string, requestId: string): Promise<MeetingQueue> {
  const requesterId = await takeFromQueue(targetId, requestId);
  try {
    const target = await db.user.findUnique({ where: { id: targetId }, select: { name: true } });
    const name = target?.name ?? "";
    await sendPushToUsers([requesterId], {
      title: PUSH_TEXT.meetingInviteTitle(name),
      body: PUSH_TEXT.meetingInviteBody(name),
      url: PUSH_TEXT.url,
    });
  } catch (err) {
    console.error("Meeting invite push failed", err instanceof Error ? err.message : err);
  }
  return queueAfterRemoval(targetId, requesterId);
}

// "Bỏ qua": removes the request, no push.
export async function dismissMeeting(targetId: string, requestId: string): Promise<MeetingQueue> {
  const requesterId = await takeFromQueue(targetId, requestId);
  return queueAfterRemoval(targetId, requesterId);
}

// Quick reply ("10 phút nữa"): stored on the request, which keeps its place in the queue,
// and pushed to the requester. A new reply replaces the old one. 404 like the invite.
export async function replyMeeting(targetId: string, requestId: string, reply: string): Promise<MeetingQueue> {
  const { count } = await db.meetingRequest.updateMany({ where: { id: requestId, targetId }, data: { reply } });
  if (count === 0) throw new HttpError(404, "Không tìm thấy yêu cầu này");

  const queue = await getMeetingQueue(targetId);
  await announce(
    targetId,
    [],
    queue.items.map((i) => i.requesterId),
  );
  const requesterId = queue.items.find((i) => i.id === requestId)?.requesterId;
  if (requesterId) {
    try {
      const target = await db.user.findUnique({ where: { id: targetId }, select: { name: true } });
      await sendPushToUsers([requesterId], {
        title: PUSH_TEXT.meetingReplyTitle(target?.name ?? ""),
        body: reply,
        url: PUSH_TEXT.url,
      });
    } catch (err) {
      console.error("Meeting reply push failed", err instanceof Error ? err.message : err);
    }
  }
  return queue;
}
