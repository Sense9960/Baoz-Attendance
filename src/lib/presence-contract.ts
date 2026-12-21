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
};

// GET /api/presence/me (BOSS, ADMIN) and the response of PUT /api/presence/me.
// Always the full, unfiltered status of the signed-in user.
export type MyPresence = PresenceCard & {
  watcherCount: number; // how many people wait for "Báo khi rảnh" (count only, no names)
};

// Error body of every /api route (see lib/http.ts errorResponse()).
export type ApiError = { error: string; issues?: unknown[] };

// SSE events of GET /api/presence/stream (step 6). Event name = `type`.
export type PresenceEvent =
  | { type: "snapshot"; cards: PresenceCard[] }
  | { type: "update"; card: PresenceCard };
