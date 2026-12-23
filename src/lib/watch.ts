// "Báo khi rảnh" subscriptions. The Watch table is the only store (one-shot rows,
// deleted when the push is sent). Privacy: never log who watches whom.
import { publishPresenceChange } from "@/lib/bus";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { getPresenceCard } from "@/lib/presence";
import type { WatchList, WatchResult } from "@/lib/presence-contract";

export async function listWatches(watcherId: string): Promise<WatchList> {
  const rows = await db.watch.findMany({
    where: { watcherId },
    orderBy: { createdAt: "asc" },
    select: { targetId: true },
  });
  return { targetIds: rows.map((r) => r.targetId) };
}

// Re-renders the (on-board) target's card on every open stream, so the watcher's own
// card (and only theirs) flips `watching`. The bus carries ids only, never the watcher.
function refreshTargetCard(targetId: string): void {
  try {
    publishPresenceChange({ userId: targetId, showStatus: true });
  } catch (err) {
    console.error("Presence bus publish failed", err instanceof Error ? err.message : err);
  }
}

// 400 watching yourself, 404 unknown target or not on the board, 409 target is
// visibly AVAILABLE right now. A hidden target can be watched (its status is not shown).
// Idempotent: watching twice keeps one row.
export async function addWatch(watcherId: string, targetId: string, now: Date = new Date()): Promise<WatchResult> {
  if (watcherId === targetId) throw new HttpError(400, "Không thể tự đăng ký báo cho chính mình");

  const target = await db.user.findUnique({ where: { id: targetId }, select: { showStatus: true } });
  if (!target?.showStatus) throw new HttpError(404, "Không tìm thấy người này");

  // As the watcher sees it: expiry applied, status null when hidden.
  const card = await getPresenceCard(targetId, watcherId, now);
  if (card.status === "AVAILABLE") throw new HttpError(409, "Người này đang rảnh");

  await db.watch.upsert({
    where: { watcherId_targetId: { watcherId, targetId } },
    create: { watcherId, targetId },
    // Not empty on purpose: Prisma then sends one INSERT ... ON CONFLICT. With {} it reads first,
    // and two quick taps can both try to insert (D1 has no transactions).
    update: { watcherId },
  });
  refreshTargetCard(targetId);
  return { targetId, watching: true };
}

// Account changes (lib/users.ts): drops the watches this user holds and/or those on them.
export async function clearWatchesOf(userId: string, sides: { asWatcher: boolean; asTarget: boolean }): Promise<void> {
  if (sides.asWatcher) await db.watch.deleteMany({ where: { watcherId: userId } });
  if (sides.asTarget) await db.watch.deleteMany({ where: { targetId: userId } });
}

// Idempotent: cancelling a watch that does not exist is fine.
export async function removeWatch(watcherId: string, targetId: string): Promise<WatchResult> {
  const { count } = await db.watch.deleteMany({ where: { watcherId, targetId } });
  if (count > 0) {
    const target = await db.user.findUnique({ where: { id: targetId }, select: { showStatus: true } });
    if (target?.showStatus) refreshTargetCard(targetId); // off-board cards never go on the stream
  }
  return { targetId, watching: false };
}
