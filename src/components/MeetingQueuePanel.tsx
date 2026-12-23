"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MEETING_REPLY_PRESETS, type MeetingQueue } from "@/lib/presence-contract";
import { COMMON_TEXT, MEETING_TEXT } from "@/lib/ui-text";
import { ApiRequestError, apiJson } from "./api-client";
import { formatWait, removeQueueItem } from "./meeting-logic";
import { MeetingNotifyButton } from "./MeetingNotifyButton";
import type { useMeetingQueue } from "./useMeetingQueue";
import { cn } from "@/lib/utils";

// Boss/admin block: who asked to meet, oldest first. Collapses to one row when nobody waits.
function queueError(err: unknown): string {
  return err instanceof ApiRequestError && err.status === 0 ? COMMON_TEXT.offline : MEETING_TEXT.error;
}

export function MeetingQueuePanel({ queue }: { queue: ReturnType<typeof useMeetingQueue> }) {
  const { items, setItems, loaded, loadFailed, refetch } = queue;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  // Keep the "chờ N phút" labels fresh.
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  async function act(id: string, kind: "invite" | "dismiss") {
    setBusyId(id);
    setError(null);
    const snapshot = items;
    setItems((prev) => removeQueueItem(prev, id));
    try {
      const path = `/api/meeting/queue/${encodeURIComponent(id)}`;
      const next =
        kind === "invite"
          ? await apiJson<MeetingQueue>(`${path}/invite`, { method: "POST" })
          : await apiJson<MeetingQueue>(path, { method: "DELETE" });
      setItems(next.items);
    } catch (err) {
      setItems(snapshot);
      setError(queueError(err));
      void refetch();
    } finally {
      setBusyId(null);
    }
  }

  async function reply(id: string, text: string) {
    setBusyId(id);
    setError(null);
    try {
      const next = await apiJson<MeetingQueue>(`/api/meeting/queue/${encodeURIComponent(id)}/reply`, {
        method: "POST",
        body: JSON.stringify({ reply: text }),
      });
      setItems(next.items);
    } catch (err) {
      setError(queueError(err));
      void refetch();
    } finally {
      setBusyId(null);
    }
  }

  const collapsed = items.length === 0 && !loadFailed;

  // Children keep their positions in both layouts so MeetingNotifyButton is never remounted.
  return (
    <Card
      className={cn(
        "rounded-2xl shadow-sm",
        collapsed ? "flex-row flex-wrap items-center justify-between gap-2 px-4 py-2" : "gap-3 p-4",
      )}
    >
      <div className={cn("flex items-center justify-between gap-2", collapsed && "sr-only")}>
        <h2 className="text-base font-semibold">{MEETING_TEXT.queueTitle}</h2>
        {items.length > 0 && (
          <span className="text-sm text-muted-foreground">{MEETING_TEXT.queueCount(items.length)}</span>
        )}
      </div>

      {collapsed ? (
        <p className="text-sm text-muted-foreground" aria-busy={!loaded}>
          {loaded ? MEETING_TEXT.queueEmpty : "…"}
        </p>
      ) : !loaded ? (
        <p className="text-sm text-muted-foreground" aria-busy="true">
          …
        </p>
      ) : loadFailed && items.length === 0 ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-sm text-destructive">
            {MEETING_TEXT.queueLoadError}
          </p>
          <Button variant="outline" className="h-11 px-4" onClick={() => void refetch()}>
            {MEETING_TEXT.queueRetry}
          </Button>
        </div>
      ) : (
        <ol className="flex flex-col gap-3" aria-live="polite">
          {items.map((item) => {
            const busy = busyId === item.id;
            return (
              <li key={item.id} className="flex flex-col gap-2 rounded-xl border p-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-medium">{item.requesterName}</p>
                  {item.requesterTitle && (
                    <p className="truncate text-sm text-muted-foreground">{item.requesterTitle}</p>
                  )}
                </div>
                <p className="line-clamp-2 text-sm text-foreground/80">{item.reason ?? MEETING_TEXT.noReason}</p>
                <p className="text-xs text-muted-foreground">
                  {formatWait(item.createdAt, now) === MEETING_TEXT.justNow
                    ? MEETING_TEXT.justNow
                    : MEETING_TEXT.waited(formatWait(item.createdAt, now))}
                </p>
                <div role="group" aria-label={MEETING_TEXT.replyGroup(item.requesterName)} className="flex flex-col gap-1.5">
                  <p className="text-xs text-muted-foreground">{MEETING_TEXT.replyLabel}</p>
                  <div className="flex flex-wrap gap-2">
                    {MEETING_REPLY_PRESETS.map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        variant={item.reply === preset ? "default" : "outline"}
                        aria-pressed={item.reply === preset}
                        className="h-11 rounded-full px-4"
                        disabled={busy}
                        onClick={() => void reply(item.id, preset)}
                      >
                        {preset}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="lg"
                    className="h-11 flex-1"
                    disabled={busy}
                    aria-label={MEETING_TEXT.inviteLabel(item.requesterName)}
                    onClick={() => void act(item.id, "invite")}
                  >
                    {MEETING_TEXT.invite}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="h-11 flex-1"
                    disabled={busy}
                    aria-label={MEETING_TEXT.dismissLabel(item.requesterName)}
                    onClick={() => void act(item.id, "dismiss")}
                  >
                    {MEETING_TEXT.dismiss}
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {loadFailed && items.length > 0 && (
        <p role="status" className="w-full text-sm text-destructive">
          {MEETING_TEXT.queueStale}
        </p>
      )}

      <MeetingNotifyButton compact={collapsed} />

      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      )}
    </Card>
  );
}
