"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BOARD_TEXT, MEETING_TEXT } from "@/lib/ui-text";
import { canShowMeetingButton, requestForTarget } from "./meeting-logic";
import { MeetingRequestButton } from "./MeetingRequestButton";
import { SecretaryControls } from "./SecretaryControls";
import { StatusCard } from "./StatusCard";
import { useMeetingRequests } from "./useMeetingRequests";
import { ConnectionBanner } from "./ConnectionBanner";
import { usePresenceStream } from "./usePresenceStream";
import { cardSignature, VIEWER_CARD_EVENT } from "./viewer-card";
import { WatchButton } from "./WatchButton";
import { canShowWatchButton, isWatching, pruneOverrides, type WatchOverrides } from "./watch-logic";

// Realtime board: GET /api/presence, then live updates over SSE (usePresenceStream).
export function PresenceBoard({
  viewerId,
  hideViewerCard = false,
  canSetForOthers = false,
}: {
  viewerId?: string;
  hideViewerCard?: boolean;
  canSetForOthers?: boolean; // SECRETARY
}) {
  const { cards: allCards, status, connected, reload } = usePresenceStream();
  // Status editors already see their own state in the panel above the board.
  const cards = hideViewerCard && viewerId ? allCards.filter((c) => c.userId !== viewerId) : allCards;
  const [overrides, setOverrides] = useState<WatchOverrides>({});
  const meetings = useMeetingRequests();
  const { requests, setRequests, refetch: refetchRequests } = meetings;
  // Targets whose "Xin gặp" form is open: it stays (with the typed text) if they hide.
  const [drafting, setDrafting] = useState<readonly string[]>([]);
  const setDraft = useCallback((targetId: string, open: boolean) => {
    setDrafting((prev) => {
      const rest = prev.filter((id) => id !== targetId);
      return open ? [...rest, targetId] : rest;
    });
  }, []);

  // Tell the boss panel when the viewer's own card changes (the first value is skipped).
  const viewerCard = allCards.find((c) => c.userId === viewerId);
  const viewerSignature = viewerCard ? cardSignature(viewerCard) : null;
  const lastSignature = useRef<string | null>(null);
  useEffect(() => {
    if (viewerSignature === null) return;
    if (lastSignature.current !== null && lastSignature.current !== viewerSignature) {
      window.dispatchEvent(new Event(VIEWER_CARD_EVENT));
    }
    lastSignature.current = viewerSignature;
  }, [viewerSignature]);

  // Drop overrides once a card arrives carrying the same value.
  useEffect(() => {
    setOverrides((prev) => pruneOverrides(cards, prev));
  }, [cards]);

  const setOverride = useCallback((targetId: string, value: boolean | undefined) => {
    setOverrides((prev) => {
      const next = { ...prev };
      if (value === undefined) delete next[targetId];
      else next[targetId] = value;
      return next;
    });
  }, []);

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
      <ConnectionBanner connected={connected} />
      {!meetings.loaded && meetings.loadFailed && (
        <Alert variant="destructive" className="flex flex-col items-start gap-2 rounded-2xl p-4">
          <AlertDescription className="text-destructive">{MEETING_TEXT.requestsLoadError}</AlertDescription>
          <Button variant="outline" className="h-11 px-4" onClick={() => void refetchRequests()}>
            {BOARD_TEXT.retry}
          </Button>
        </Alert>
      )}
      {/* Editors have their own panel above: no "nobody here" box under it. */}
      {cards.length === 0 ? (
        hideViewerCard && viewerId ? null : (
          <Card className="items-center rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground ring-0">
            {BOARD_TEXT.empty}
          </Card>
        )
      ) : (
        <div className="flex flex-col gap-4" aria-live="polite">
          {cards.map((card) => {
            const request = requestForTarget(requests, card.userId);
            const showMeeting = meetings.loaded && canShowMeetingButton(card, viewerId, !!request || drafting.includes(card.userId));
            return (
              <StatusCard
                key={card.userId}
                card={card}
                action={
                  canSetForOthers || canShowWatchButton(card, viewerId) || showMeeting ? (
                    <div className="flex flex-col gap-3">
                      {canSetForOthers && card.isBoss && card.userId !== viewerId && <SecretaryControls card={card} />}
                      {canShowWatchButton(card, viewerId) && (
                        <WatchButton
                          targetId={card.userId}
                          watching={isWatching(card, overrides)}
                          onOptimistic={setOverride}
                        />
                      )}
                      {showMeeting && (
                        <MeetingRequestButton
                          targetId={card.userId}
                          targetName={card.name}
                          canAskAgain={canShowMeetingButton(card, viewerId)}
                          request={request}
                          setRequests={setRequests}
                          refetch={refetchRequests}
                          onEditingChange={setDraft}
                        />
                      )}
                    </div>
                  ) : undefined
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
