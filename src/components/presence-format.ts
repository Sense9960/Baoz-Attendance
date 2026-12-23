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

export function formatTime(iso: string): string {
  return TIME_FORMAT.format(new Date(iso));
}

// "HH:mm" (Vietnam time) -> ISO string with +07:00 offset; rolls to tomorrow when already past.
export function timeToUntilIso(hhmm: string, now: Date = new Date()): string {
  const today = DATE_FORMAT.format(now);
  const candidate = new Date(`${today}T${hhmm}:00+07:00`);
  if (candidate.getTime() > now.getTime()) return candidate.toISOString();
  return new Date(candidate.getTime() + 24 * 60 * 60 * 1000).toISOString();
}

// "Đang họp · tới 11:00" / "Đang họp · không hẹn giờ".
export function presenceSummary(status: Status, until: string | null): string {
  const timer = until ? ME_TEXT.summaryUntil(formatTime(until)) : ME_TEXT.summaryNoTimer;
  return `${STATUS_META[status].label} · ${timer}`;
}
