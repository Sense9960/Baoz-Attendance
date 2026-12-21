// Single source of status label + color (see .agents/skills/ui-design/SKILL.md).
import type { Status } from "@/lib/presence-contract";

export type StatusMeta = {
  label: string;
  dot: string; // Tailwind bg-* class for the colored dot
};

export const STATUS_META: Record<Status, StatusMeta> = {
  AVAILABLE: { label: "Có mặt", dot: "bg-green-500" },
  BUSY: { label: "Đang họp", dot: "bg-orange-500" },
  DND: { label: "Không làm phiền", dot: "bg-red-500" },
  AWAY: { label: "Ra ngoài", dot: "bg-gray-500" },
  OFF: { label: "Không ở văn phòng", dot: "bg-gray-300" },
};

export const HIDDEN_META: StatusMeta = { label: "Không hiển thị", dot: "bg-gray-200" };

// `status === null` means hidden by the owner (filtered on the server).
export function getStatusMeta(status: Status | null): StatusMeta {
  return status === null ? HIDDEN_META : STATUS_META[status];
}
