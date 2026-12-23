"use client";

import { BellRing, Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { WatchResult } from "@/lib/presence-contract";
import { WATCH_TEXT } from "@/lib/ui-text";
import { ApiRequestError, apiJson } from "./api-client";
import { ensurePushSubscription } from "./push-client";
import { type PushHint, pushResultToHint, watchErrorMessage } from "./watch-logic";

type Props = {
  targetId: string;
  watching: boolean;
  // Optimistic local state owned by the board; `undefined` rolls back to the card value.
  onOptimistic: (targetId: string, watching: boolean | undefined) => void;
};

export function WatchButton({ targetId, watching, onOptimistic }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<PushHint>(null);

  async function subscribe() {
    setPending(true);
    setError(null);
    // Asked inside the tap (iOS requires it); the registration does not wait for the answer.
    const push = ensurePushSubscription();
    try {
      await apiJson<WatchResult>(`/api/watch/${encodeURIComponent(targetId)}`, { method: "POST" });
      onOptimistic(targetId, true);
      void push.then((result) => setHint(pushResultToHint(result)));
    } catch (err) {
      onOptimistic(targetId, undefined);
      setError(watchErrorMessage(err instanceof ApiRequestError ? err.status : undefined));
    } finally {
      setPending(false);
    }
  }

  async function cancel() {
    setPending(true);
    setError(null);
    onOptimistic(targetId, false);
    try {
      await apiJson<WatchResult>(`/api/watch/${encodeURIComponent(targetId)}`, { method: "DELETE" });
      setHint(null);
    } catch (err) {
      onOptimistic(targetId, undefined);
      setError(watchErrorMessage(err instanceof ApiRequestError ? err.status : undefined));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {watching ? (
        <div className="flex items-center gap-2">
          <p className="flex min-h-11 flex-1 items-center gap-2 text-sm font-medium">
            <Check aria-hidden className="size-4 shrink-0" />
            {WATCH_TEXT.subscribed}
          </p>
          <Button variant="outline" size="lg" className="h-11 min-w-20 px-4" disabled={pending} onClick={cancel}>
            {WATCH_TEXT.cancel}
          </Button>
        </div>
      ) : (
        <Button size="lg" className="h-12 w-full gap-2 rounded-xl text-base" disabled={pending} onClick={subscribe}>
          <BellRing aria-hidden className="size-5" />
          {pending ? WATCH_TEXT.subscribing : WATCH_TEXT.notify}
        </Button>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {watching && hint && (
        <p role="status" className="text-xs text-muted-foreground">
          {hint.message}{" "}
          {hint.showInstallLink && (
            <Link href="/install" className="inline-flex min-h-11 items-center underline underline-offset-2">
              {WATCH_TEXT.installLink}
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
