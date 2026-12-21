"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BOARD_TEXT } from "@/lib/ui-text";
import { StatusCard } from "./StatusCard";
import { usePresenceStream } from "./usePresenceStream";

// Realtime board: GET /api/presence, then live updates over SSE (usePresenceStream).
export function PresenceBoard() {
  const { cards, status, connected, reload } = usePresenceStream();

  if (status === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <p className="sr-only">{BOARD_TEXT.loading}</p>
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    );
  }

  if (status === "error") {
    return (
      <Alert variant="destructive" className="flex flex-col items-start gap-2 rounded-2xl p-4">
        <AlertDescription className="text-destructive">{BOARD_TEXT.loadError}</AlertDescription>
        <Button variant="outline" className="h-11 px-4" onClick={reload}>
          {BOARD_TEXT.retry}
        </Button>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!connected && (
        <p role="status" className="text-center text-xs text-muted-foreground">
          {BOARD_TEXT.reconnecting}
        </p>
      )}
      {cards.length === 0 ? (
        <Card className="items-center rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground ring-0">
          {BOARD_TEXT.empty}
        </Card>
      ) : (
        <div className="flex flex-col gap-4" aria-live="polite">
          {cards.map((card) => (
            <StatusCard key={card.userId} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
