// Single source of status label + color (see .agents/skills/ui-design/SKILL.md).
// Class strings are written out in full so Tailwind can detect them.
import type { Status } from "@/lib/presence-contract";

export type StatusMeta = {
  label: string;
  dot: string; // solid dot color
  pill: string; // soft background + strong text of the same hue (status badge)
  tile: string; // selected state of the big status buttons on /me
};

export const STATUS_META: Record<Status, StatusMeta> = {
  AVAILABLE: {
    label: "Có mặt",
    dot: "bg-green-500",
    pill: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
    tile: "border-green-500 bg-green-50 text-green-900 dark:bg-green-500/15 dark:text-green-200",
  },
  BUSY: {
    label: "Đang họp",
    dot: "bg-orange-500",
    pill: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
    tile: "border-orange-500 bg-orange-50 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200",
  },
  DND: {
    label: "Không làm phiền",
    dot: "bg-red-500",
    pill: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
    tile: "border-red-500 bg-red-50 text-red-900 dark:bg-red-500/15 dark:text-red-200",
  },
  AWAY: {
    label: "Ra ngoài",
    dot: "bg-gray-500",
    pill: "bg-gray-200 text-gray-800 dark:bg-gray-500/20 dark:text-gray-200",
    tile: "border-gray-500 bg-gray-100 text-gray-900 dark:bg-gray-500/20 dark:text-gray-100",
  },
  OFF: {
    label: "Không ở văn phòng",
    dot: "bg-gray-300",
    pill: "bg-gray-100 text-gray-600 dark:bg-gray-500/10 dark:text-gray-400",
    tile: "border-gray-400 bg-gray-50 text-gray-700 dark:bg-gray-500/10 dark:text-gray-300",
  },
};

export const HIDDEN_META: StatusMeta = {
  label: "Không hiển thị",
  dot: "bg-gray-200",
  pill: "bg-transparent text-muted-foreground",
  tile: "border-border bg-muted text-muted-foreground",
};

// `status === null` means hidden by the owner (filtered on the server).
export function getStatusMeta(status: Status | null): StatusMeta {
  return status === null ? HIDDEN_META : STATUS_META[status];
}
