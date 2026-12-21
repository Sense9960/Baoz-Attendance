import { Clock } from "lucide-react";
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

function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function StatusCard({ card, action }: Props) {
  const hidden = card.status === null;
  const meta = getStatusMeta(card.status);

  return (
    <article
      className={cn(
        "flex flex-col gap-4 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm",
        hidden && "border-dashed bg-card/60 shadow-none",
      )}
    >
      <header className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-full text-lg font-semibold",
            hidden ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
          )}
        >
          {initial(card.name)}
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold leading-tight">{card.name}</h2>
          {card.title && <p className="truncate text-sm text-muted-foreground">{card.title}</p>}
        </div>
      </header>

      <div
        className={cn(
          "inline-flex w-fit items-center gap-2.5 rounded-full px-4 py-2 text-lg font-semibold",
          meta.pill,
          hidden && "px-0",
        )}
      >
        <span aria-hidden className={cn("size-3 shrink-0 rounded-full", meta.dot)} />
        <span>{meta.label}</span>
      </div>

      {!hidden && card.note && (
        <blockquote className="line-clamp-2 border-l-2 border-primary/30 pl-3 text-sm italic text-foreground/80">
          {card.note}
        </blockquote>
      )}

      {!hidden && (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock aria-hidden className="size-4 shrink-0" />
          <span>
            {BOARD_TEXT.since} {formatTime(card.updatedAt)}
            {card.until && ` · ${BOARD_TEXT.until} ${formatTime(card.until)}`}
          </span>
        </p>
      )}

      {action}
    </article>
  );
}
