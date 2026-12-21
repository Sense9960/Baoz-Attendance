import type { ReactNode } from "react";
import type { PresenceCard } from "@/lib/presence-contract";
import { getStatusMeta } from "@/lib/status-meta";
import { BOARD_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { formatTime } from "./presence-format";

type Props = {
  card: PresenceCard;
  // Slot for the "Báo khi rảnh" button (step 9).
  action?: ReactNode;
};

export function StatusCard({ card, action }: Props) {
  const hidden = card.status === null;
  const meta = getStatusMeta(card.status);

  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-xl border bg-card p-4 text-card-foreground",
        hidden && "border-dashed",
      )}
    >
      <header>
        <h2 className="text-lg font-semibold">{card.name}</h2>
        {card.title && <p className="text-sm text-muted-foreground">{card.title}</p>}
      </header>

      <div className="flex items-center gap-2">
        <span aria-hidden className={cn("size-3 shrink-0 rounded-full", meta.dot)} />
        <span className="text-xl font-medium">{meta.label}</span>
      </div>

      {!hidden && card.note && <p className="line-clamp-2 text-sm">{card.note}</p>}

      {!hidden && (
        <p className="text-sm text-muted-foreground">
          {BOARD_TEXT.since} {formatTime(card.updatedAt)}
          {card.until && ` · ${BOARD_TEXT.until} ${formatTime(card.until)}`}
        </p>
      )}

      {action}
    </article>
  );
}
