// Time helpers for the UI. Everything is shown in Asia/Ho_Chi_Minh (UTC+7, no DST).
import type { Status } from "@/lib/presence-contract";
import { STATUS_META } from "@/lib/status-meta";
import { ME_TEXT } from "@/lib/ui-text";

const TIME_FORMAT = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
});

const DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const DAY_MS = 24 * 60 * 60 * 1000;

export function formatTime(iso: string): string {
  return TIME_FORMAT.format(new Date(iso));
}

// "14:00", or "14:00 ngày mai" when that is not today in Vietnam.
export function formatUntil(iso: string, now: Date = new Date()): string {
  const day = DATE_FORMAT.format(new Date(iso));
  if (day <= DATE_FORMAT.format(now)) return formatTime(iso);
  if (day === DATE_FORMAT.format(new Date(now.getTime() + DAY_MS))) return ME_TEXT.tomorrow(formatTime(iso));
  return ME_TEXT.onDate(formatTime(iso), `${day.slice(8, 10)}/${day.slice(5, 7)}`);
}

// "HH:mm" (Vietnam time) -> ISO string with +07:00 offset; rolls to tomorrow when already past.
export function timeToUntilIso(hhmm: string, now: Date = new Date()): string {
  const today = DATE_FORMAT.format(now);
  const candidate = new Date(`${today}T${hhmm}:00+07:00`);
  if (candidate.getTime() > now.getTime()) return candidate.toISOString();
  return new Date(candidate.getTime() + DAY_MS).toISOString();
}

// "Đang họp · tới 11:00" / "Đang họp · không hẹn giờ".
export function presenceSummary(status: Status, until: string | null, now: Date = new Date()): string {
  const timer = until ? ME_TEXT.summaryUntil(formatUntil(until, now)) : ME_TEXT.summaryNoTimer;
  return `${STATUS_META[status].label} · ${timer}`;
}
