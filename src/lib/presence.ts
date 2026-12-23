// Presence business logic. `setPresence()` is the ONLY code that writes the
// PresenceStatus table (one row per user, always overwritten, no history).
// Privacy: never log notes or who watches whom from this module.
import type { Prisma, Role, Status } from "@prisma/client";
import { publishPresenceChange } from "@/lib/bus";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { PUSH_TAG, PUSH_TEXT, sendPushToUsers } from "@/lib/push";
import type { MyPresence, PresenceCard, PresenceUpdate, PushPayload } from "@/lib/presence-contract";

// Current state of one person, as stored (or as defaulted when no row exists yet).
export type PresenceState = {
  status: Status;
  note: string | null;
  until: Date | null;
  hidden: boolean;
  updatedAt: Date;
};

export type PresenceChange = {
  userId: string;
  showStatus: boolean; // whether this user is on the board
  previous: PresenceState | null; // null = the user had no PresenceStatus row yet
  current: PresenceState;
};

const presenceSelect = {
  status: true,
  note: true,
  until: true,
  hidden: true,
  updatedAt: true,
} satisfies Prisma.PresenceStatusSelect;

const userCardSelect = {
  id: true,
  name: true,
  title: true,
  role: true,
  defaultStatus: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

type UserCardRow = Prisma.UserGetPayload<{ select: typeof userCardSelect }> & {
  presence: PresenceState | null;
  watcherIds: Set<string>;
};

const MINUTE_MS = 60_000;

// `minutes` → now + minutes; `until` → that instant; neither → no timer.
// (The schema already rejects sending both.)
export function computeUntil(input: Pick<PresenceUpdate, "minutes" | "until">, now: Date): Date | null {
  if (input.minutes !== undefined) return new Date(now.getTime() + input.minutes * MINUTE_MS);
  if (input.until !== undefined) {
    const until = new Date(input.until);
    if (until.getTime() <= now.getTime()) {
      throw new HttpError(400, "Giờ hết hạn phải ở tương lai");
    }
    return until;
  }
  return null;
}

// Overwrites the status of `userId`. `note` omitted/empty = cleared, no timer =
// until cleared, `hidden` omitted = unchanged. Throws HttpError(404) for an unknown user.
export async function setPresence(
  userId: string,
  input: PresenceUpdate,
  now: Date = new Date(),
): Promise<PresenceChange> {
  const [user, previous] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, showStatus: true } }),
    db.presenceStatus.findUnique({ where: { userId }, select: presenceSelect }),
  ]);
  if (!user) throw new HttpError(404, "Không tìm thấy người dùng");

  const until = computeUntil(input, now);
  const note = input.note ?? null;

  const current = await db.presenceStatus.upsert({
    where: { userId },
    create: { userId, status: input.status, note, until, hidden: input.hidden ?? false },
    update: {
      status: input.status,
      note,
      until,
      ...(input.hidden !== undefined ? { hidden: input.hidden } : {}),
    },
    select: presenceSelect,
  });

  const change: PresenceChange = { userId, showStatus: user.showStatus, previous, current };
  await afterPresenceChange(change, user.name);
  return change;
}

// Side effects of a status change. Every change (manual, expiry, auto-off) passes here.
// The DB write already succeeded, so a side-effect failure must not fail the request.
async function afterPresenceChange(change: PresenceChange, name: string): Promise<void> {
  // Take the Watch rows BEFORE publishing, so the cards the streams build for this
  // change already show watching = false.
  let watcherIds: string[] = [];
  if (change.current.status === "AVAILABLE" && change.previous?.status !== "AVAILABLE") {
    try {
      watcherIds = await takeWatcherIds(change.userId);
    } catch (err) {
      console.error("Taking watchers failed", err instanceof Error ? err.message : err);
    }
  }

  try {
    // Only ids go on the bus; each SSE stream builds its own masked card per viewer.
    publishPresenceChange({ userId: change.userId, showStatus: change.showStatus });
  } catch (err) {
    console.error("Presence bus publish failed", err instanceof Error ? err.message : err);
  }

  if (watcherIds.length > 0) {
    try {
      await sendPushToUsers(watcherIds, availablePayload(change.userId, name));
    } catch (err) {
      console.error("Watcher notification failed", err instanceof Error ? err.message : err);
    }
  }
}

// Atomically takes (deletes and returns) every Watch on `targetId`. One DELETE ...
// RETURNING statement: if two changes race, each row goes to exactly one of them, so
// nobody is notified twice.
export async function takeWatcherIds(targetId: string): Promise<string[]> {
  const rows = await db.$queryRaw<{ watcherId: string }[]>`
    DELETE FROM "Watch" WHERE "targetId" = ${targetId} RETURNING "watcherId"`;
  return rows.map((r) => r.watcherId);
}

// "Báo khi rảnh" push. Also sent while the target is hidden (the watch is kept while
// hidden, PLAN rule 5); it never contains the note, only "<name> đang rảnh".
function availablePayload(userId: string, name: string): PushPayload {
  return {
    title: PUSH_TEXT.availableTitle(name),
    body: PUSH_TEXT.availableBody,
    url: PUSH_TEXT.url,
    tag: PUSH_TAG.available(userId),
  };
}

function isExpired(state: Pick<PresenceState, "until"> | null, now: Date): boolean {
  return state?.until != null && state.until.getTime() <= now.getTime();
}

// Reverts `userId` to its defaultStatus (note + timer cleared, hidden kept) through
// setPresence(), but only if its `until` is STILL due when re-read here. Shared by
// expiry-on-read and the scheduler, so a row handled by one is skipped by the other.
// Returns null when there was nothing to do.
export async function expirePresenceIfDue(userId: string, now: Date = new Date()): Promise<PresenceChange | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { defaultStatus: true, presence: { select: { until: true } } },
  });
  if (!user || !isExpired(user.presence, now)) return null;
  return setPresence(userId, { status: user.defaultStatus, note: null }, now);
}

// User ids whose `until` is due (scheduler). Read-only.
export async function findExpiredPresenceUserIds(now: Date = new Date()): Promise<string[]> {
  const rows = await db.presenceStatus.findMany({ where: { until: { lte: now } }, select: { userId: true } });
  return rows.map((r) => r.userId);
}

// User ids with a PresenceStatus row that is not OFF and was last changed before
// `cutoff` (today's AUTO_OFF_TIME). A status set after the cutoff is left alone. Read-only.
export async function findAutoOffUserIds(cutoff: Date): Promise<string[]> {
  const rows = await db.presenceStatus.findMany({
    where: { status: { not: "OFF" }, updatedAt: { lt: cutoff } },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}

// Sets `userId` to OFF (note + timer cleared, hidden kept) through setPresence(), if it
// is still not OFF and unchanged since `cutoff` when re-read here. Null = skipped.
export async function autoOffPresenceIfDue(
  userId: string,
  cutoff: Date,
  now: Date = new Date(),
): Promise<PresenceChange | null> {
  const row = await db.presenceStatus.findUnique({
    where: { userId },
    select: { status: true, updatedAt: true },
  });
  if (!row || row.status === "OFF" || row.updatedAt.getTime() >= cutoff.getTime()) return null;
  return setPresence(userId, { status: "OFF", note: null }, now);
}

// State of a user after applying expiry. An expired `until` reverts to the user's
// defaultStatus (note and timer cleared, hidden kept) through setPresence().
// No row yet → defaultStatus, visible, updatedAt = the user's createdAt.
async function resolveState(user: UserCardRow, now: Date): Promise<PresenceState> {
  if (isExpired(user.presence, now)) {
    const change = await expirePresenceIfDue(user.id, now);
    if (change) return change.current;
    // Someone else (scheduler or a parallel read) already handled it: read the fresh row.
    const fresh = await db.presenceStatus.findUnique({ where: { userId: user.id }, select: presenceSelect });
    if (fresh) return fresh;
  }
  return (
    user.presence ?? {
      status: user.defaultStatus,
      note: null,
      until: null,
      hidden: false,
      updatedAt: user.createdAt,
    }
  );
}

function toCard(user: UserCardRow, state: PresenceState, viewerId: string, watching: boolean): PresenceCard {
  const masked = state.hidden && viewerId !== user.id;
  return {
    userId: user.id,
    name: user.name,
    title: user.title,
    status: masked ? null : state.status,
    note: masked ? null : state.note,
    until: masked || !state.until ? null : state.until.toISOString(),
    hidden: state.hidden,
    updatedAt: state.updatedAt.toISOString(),
    watching,
    isBoss: user.role === "BOSS",
  };
}

// Card(s) loaded once and masked per viewer by the returned function. An SSE event uses one
// load for every open stream, so its number of queries does not grow with the audience
// (D1 limits the queries per request). The loaded data is unmasked: never send it as is.
// Every query is a round trip to D1, so the three tables are read in parallel, not nested.
export type CardFor = (viewerId: string) => PresenceCard;
export type CardListFor = (viewerId: string) => PresenceCard[];

async function cardFor(user: UserCardRow, now: Date): Promise<CardFor> {
  const state = await resolveState(user, now);
  return (viewerId) => toCard(user, state, viewerId, user.watcherIds.has(viewerId));
}

// Everyone with showStatus = true, by name.
export async function loadPresenceList(now: Date = new Date()): Promise<CardListFor> {
  const onBoard = { showStatus: true };
  const [users, presences, watches] = await Promise.all([
    db.user.findMany({ where: onBoard, select: userCardSelect }),
    db.presenceStatus.findMany({ where: { user: onBoard }, select: { userId: true, ...presenceSelect } }),
    db.watch.findMany({ where: { target: onBoard }, select: { targetId: true, watcherId: true } }),
  ]);
  users.sort((a, b) => a.name.localeCompare(b.name, "vi")); // SQLite would sort "Đ" after "Z"
  const presenceOf = new Map(presences.map((p) => [p.userId, p]));
  const watchersOf = new Map<string, Set<string>>(users.map((u) => [u.id, new Set()]));
  for (const { targetId, watcherId } of watches) watchersOf.get(targetId)?.add(watcherId);
  const cards = await Promise.all(
    users.map((user) =>
      cardFor({ ...user, presence: presenceOf.get(user.id) ?? null, watcherIds: watchersOf.get(user.id)! }, now),
    ),
  );
  return (viewerId) => cards.map((card) => card(viewerId));
}

async function loadCardRow(userId: string): Promise<UserCardRow> {
  const [user, presence, watches] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: userCardSelect }),
    db.presenceStatus.findUnique({ where: { userId }, select: presenceSelect }),
    db.watch.findMany({ where: { targetId: userId }, select: { watcherId: true } }),
  ]);
  if (!user) throw new HttpError(404, "Không tìm thấy người dùng");
  return { ...user, presence, watcherIds: new Set(watches.map((w) => w.watcherId)) };
}

// One person (does not require showStatus). 404 for an unknown user.
export async function loadPresenceCard(userId: string, now: Date = new Date()): Promise<CardFor> {
  return cardFor(await loadCardRow(userId), now);
}

// Cards of everyone on the board as seen by `viewerId`. Hidden cards are masked here, on
// the server, for every viewer except the owner.
export async function getPresenceList(viewerId: string, now: Date = new Date()): Promise<PresenceCard[]> {
  return (await loadPresenceList(now))(viewerId);
}

// One card as seen by `viewerId`. 404 for an unknown user.
export async function getPresenceCard(
  userId: string,
  viewerId: string,
  now: Date = new Date(),
): Promise<PresenceCard> {
  return (await loadPresenceCard(userId, now))(viewerId);
}

// The signed-in user's own, unfiltered status plus how many people wait for
// "Báo khi rảnh" on them (count only).
export async function getMyPresence(userId: string, now: Date = new Date()): Promise<MyPresence> {
  const row = await loadCardRow(userId);
  const card = await cardFor(row, now);
  return { ...card(userId), watcherCount: row.watcherIds.size };
}

// Changes someone else's status. ADMIN: anyone, same rules as their own. SECRETARY: only a
// BOSS on the board (404 otherwise, as if unknown), and never `hidden`, which is the boss's
// own choice (403). A secretary who omits `note` keeps the current one: while the card is
// hidden they cannot see it, so they must not delete it by accident.
export async function setPresenceFor(
  editorRole: Role,
  targetId: string,
  input: PresenceUpdate,
  now: Date = new Date(),
): Promise<PresenceChange> {
  if (editorRole === "ADMIN") return setPresence(targetId, input, now);
  if (editorRole !== "SECRETARY") throw new HttpError(403, "Không có quyền");
  if (input.hidden !== undefined) throw new HttpError(403, "Chỉ sếp mới được ẩn hoặc hiện trạng thái");

  const target = await db.user.findUnique({
    where: { id: targetId },
    select: { role: true, showStatus: true, presence: { select: { note: true, until: true } } },
  });
  if (target?.role !== "BOSS" || !target.showStatus) throw new HttpError(404, "Không tìm thấy người dùng");
  const currentNote = target.presence && !isExpired(target.presence, now) ? target.presence.note : null;
  return setPresence(targetId, { ...input, note: input.note === undefined ? currentNote : input.note }, now);
}
