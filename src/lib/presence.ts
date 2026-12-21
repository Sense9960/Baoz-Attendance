// Presence business logic. `setPresence()` is the ONLY code that writes the
// PresenceStatus table (one row per user, always overwritten, no history).
// Privacy: never log notes or who watches whom from this module.
import type { Prisma, Status } from "@prisma/client";
import { publishPresenceChange } from "@/lib/bus";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { MyPresence, PresenceCard, PresenceUpdate } from "@/lib/presence-contract";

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
  defaultStatus: true,
  createdAt: true,
  presence: { select: presenceSelect },
} satisfies Prisma.UserSelect;

type UserCardRow = Prisma.UserGetPayload<{ select: typeof userCardSelect }>;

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
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, showStatus: true, presence: { select: presenceSelect } },
  });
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

  const change: PresenceChange = { userId, showStatus: user.showStatus, previous: user.presence, current };
  await afterPresenceChange(change);
  return change;
}

// Side effects of a status change. Every change (manual, expiry, auto-off) passes here.
// The DB write already succeeded, so a side-effect failure must not fail the request.
// TODO(step 9): if current.status === "AVAILABLE" && previous?.status !== "AVAILABLE",
//               send Web Push to the watchers of `userId`, then delete those Watch rows.
async function afterPresenceChange(change: PresenceChange): Promise<void> {
  try {
    // Only ids go on the bus; each SSE stream builds its own masked card per viewer.
    publishPresenceChange({ userId: change.userId, showStatus: change.showStatus });
  } catch (err) {
    console.error("Presence bus publish failed", err instanceof Error ? err.message : err);
  }
}

function isExpired(state: PresenceState | null, now: Date): boolean {
  return state?.until != null && state.until.getTime() <= now.getTime();
}

// State of a user after applying expiry. An expired `until` reverts to the user's
// defaultStatus (note and timer cleared, hidden kept) through setPresence().
// No row yet → defaultStatus, visible, updatedAt = the user's createdAt.
async function resolveState(user: UserCardRow, now: Date): Promise<PresenceState> {
  if (isExpired(user.presence, now)) {
    const change = await setPresence(user.id, { status: user.defaultStatus, note: null }, now);
    return change.current;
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
  };
}

function watchedBySelect(viewerId: string) {
  return { where: { watcherId: viewerId }, select: { watcherId: true } } as const;
}

// Cards of everyone with showStatus = true, as seen by `viewerId`. Hidden cards
// are masked here, on the server, for every viewer except the owner.
export async function getPresenceList(viewerId: string, now: Date = new Date()): Promise<PresenceCard[]> {
  const users = await db.user.findMany({
    where: { showStatus: true },
    orderBy: { name: "asc" },
    select: { ...userCardSelect, watchedBy: watchedBySelect(viewerId) },
  });
  return Promise.all(
    users.map(async (user) => toCard(user, await resolveState(user, now), viewerId, user.watchedBy.length > 0)),
  );
}

// One card as seen by `viewerId` (does not require showStatus). 404 for an unknown user.
export async function getPresenceCard(
  userId: string,
  viewerId: string,
  now: Date = new Date(),
): Promise<PresenceCard> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { ...userCardSelect, watchedBy: watchedBySelect(viewerId) },
  });
  if (!user) throw new HttpError(404, "Không tìm thấy người dùng");
  return toCard(user, await resolveState(user, now), viewerId, user.watchedBy.length > 0);
}

// The signed-in user's own, unfiltered status plus how many people wait for
// "Báo khi rảnh" on them (count only).
export async function getMyPresence(userId: string, now: Date = new Date()): Promise<MyPresence> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      ...userCardSelect,
      watchedBy: watchedBySelect(userId),
      _count: { select: { watchedBy: true } },
    },
  });
  if (!user) throw new HttpError(404, "Không tìm thấy người dùng");
  const card = toCard(user, await resolveState(user, now), userId, user.watchedBy.length > 0);
  return { ...card, watcherCount: user._count.watchedBy };
}
