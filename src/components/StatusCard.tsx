import { Clock } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PresenceCard } from "@/lib/presence-contract";
import { getStatusMeta } from "@/lib/status-meta";
import { BOARD_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { formatTime, formatUntil } from "./presence-format";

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
    <Card
      className={cn("gap-4 rounded-2xl p-4 shadow-sm", hidden && "border border-dashed bg-card/60 shadow-none ring-0")}
    >
      <CardHeader className="flex items-center gap-3 p-0">
        <Avatar aria-hidden className="size-11">
          <AvatarFallback
            className={cn(
              "text-lg font-semibold",
              hidden ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
            )}
          >
            {initial(card.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <CardTitle className="truncate text-base font-semibold">
            <h2 className="truncate">{card.name}</h2>
          </CardTitle>
          {card.title && <CardDescription className="truncate">{card.title}</CardDescription>}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 p-0">
        <Badge className={cn("h-auto gap-2.5 px-4 py-2 text-lg font-semibold", meta.pill, hidden && "px-0")}>
          <span aria-hidden className={cn("size-3 shrink-0 rounded-full", meta.dot)} />
          {meta.label}
        </Badge>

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
              {card.until && ` · ${BOARD_TEXT.until} ${formatUntil(card.until)}`}
            </span>
          </p>
        )}

        {action}
      </CardContent>
    </Card>
  );
}
