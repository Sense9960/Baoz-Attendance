"use client";

import { CalendarClock, Check } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MEETING_REASON_MAX_LENGTH,
  type MeetingCancelResult,
  type MyMeetingRequest,
} from "@/lib/presence-contract";
import { MEETING_TEXT, WATCH_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { ApiRequestError, apiJson } from "./api-client";
import {
  displayPosition,
  isReasonTooLong,
  meetingErrorMessage,
  meetingPushHint,
  positionLabel,
  reasonCounter,
  removeRequest,
  replaceRequest,
  upsertRequest,
} from "./meeting-logic";
import { ensurePushSubscription } from "./push-client";
import type { PushHint } from "./watch-logic";

type Props = {
  targetId: string;
  targetName: string;
  canAskAgain: boolean; // false once the card no longer offers "Xin gặp" (hidden)
  request: MyMeetingRequest | undefined;
  // Optimistic list owned by the board (useMeetingRequests).
  setRequests: (updater: (prev: MyMeetingRequest[]) => MyMeetingRequest[]) => void;
  refetch: () => Promise<void>;
  onEditingChange: (targetId: string, editing: boolean) => void;
};

export function MeetingRequestButton({ targetId, targetName, canAskAgain, request, setRequests, refetch, onEditingChange }: Props) {
  const inputId = useId();
  const [editing, setEditingState] = useState(false);
  const setEditing = (next: boolean) => {
    setEditingState(next);
    onEditingChange(targetId, next);
  };
  // They hid while this new request was being typed.
  const blocked = !request && !canAskAgain;
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<PushHint>(null);

  const url = `/api/meeting/${encodeURIComponent(targetId)}`;
  const tooLong = isReasonTooLong(reason);

  function open() {
    setReason(request?.reason ?? "");
    setError(null);
    setEditing(true);
  }

  function submit() {
    if (tooLong || blocked) return;
    const trimmed = reason.trim();
    void send(trimmed === "" ? null : trimmed);
  }

  async function send(value: string | null) {
    // Asks for notification permission straight from the click; the request is sent
    // whatever the answer is (or while the prompt is still open).
    void ensurePushSubscription().then((result) => setHint(meetingPushHint(result)));
    setPending(true);
    setError(null);
    const snapshot = request;
    setRequests((prev) => upsertRequest(prev, targetId, value, new Date().toISOString()));
    setEditing(false);
    try {
      const saved = await apiJson<MyMeetingRequest>(url, {
        method: "POST",
        body: JSON.stringify({ reason: value }),
      });
      setRequests((prev) => replaceRequest(prev, saved));
      void refetch();
    } catch (err) {
      setRequests((prev) => (snapshot ? replaceRequest(prev, snapshot) : removeRequest(prev, targetId)));
      setError(meetingErrorMessage(err instanceof ApiRequestError ? err.status : undefined));
    } finally {
      setPending(false);
    }
  }

  // Cancels a waiting request, or acknowledges an outcome ("Đã hiểu").
  async function cancel() {
    if (!request) return;
    const snapshot = request;
    setPending(true);
    setError(null);
    setEditing(false);
    setRequests((prev) => removeRequest(prev, targetId));
    try {
      await apiJson<MeetingCancelResult>(url, { method: "DELETE" });
      void refetch();
    } catch (err) {
      setRequests((prev) => replaceRequest(prev, snapshot));
      setError(meetingErrorMessage(err instanceof ApiRequestError ? err.status : undefined));
    } finally {
      setPending(false);
    }
  }

  // `outcome` comes first: a resolved request has position 0, like the "sending" placeholder.
  const outcome = request?.outcome ?? null;
  const position = request ? displayPosition(request) : null;

  return (
    <div className="flex flex-col gap-2">
      {request && outcome ? (
        <div
          className={cn(
            "flex flex-col gap-3 rounded-xl border-2 p-3",
            outcome === "invited" ? "border-primary bg-primary/15" : "border-border bg-muted/40",
          )}
        >
          <p
            role="status"
            className={cn("break-words", outcome === "invited" ? "text-lg font-semibold" : "text-base font-medium")}
          >
            {outcome === "invited" ? MEETING_TEXT.invited(targetName) : MEETING_TEXT.notNow(targetName)}
          </p>
          <div className="flex gap-2">
            {outcome === "dismissed" && canAskAgain && (
              <Button size="lg" className="h-11 flex-1" disabled={pending} onClick={() => void send(request.reason)}>
                {MEETING_TEXT.askAgain}
              </Button>
            )}
            <Button
              variant={outcome === "invited" ? "default" : "outline"}
              size="lg"
              className="h-11 flex-1"
              disabled={pending}
              onClick={cancel}
            >
              {MEETING_TEXT.acknowledge}
            </Button>
          </div>
        </div>
      ) : editing ? (
        <form
          className="flex flex-col gap-2 rounded-xl border bg-muted/40 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Label htmlFor={inputId} className="text-sm">
            {MEETING_TEXT.reasonLabel}
          </Label>
          <Input
            id={inputId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={MEETING_TEXT.reasonPlaceholder}
            maxLength={MEETING_REASON_MAX_LENGTH + 20}
            autoComplete="off"
            aria-invalid={tooLong}
            className="h-11"
          />
          <p
            className={cn("text-right text-xs", tooLong ? "text-destructive" : "text-muted-foreground")}
            aria-live="polite"
          >
            {reasonCounter(reason)}
          </p>
          {blocked && (
            <p role="status" className="text-sm text-muted-foreground">
              {MEETING_TEXT.targetHidden(targetName)}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" size="lg" className="h-11 flex-1" disabled={pending || tooLong || blocked}>
              {request ? MEETING_TEXT.update : MEETING_TEXT.send}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-11 px-4"
              onClick={() => setEditing(false)}
            >
              {MEETING_TEXT.close}
            </Button>
          </div>
        </form>
      ) : request ? (
        <div className="flex flex-col gap-2 rounded-xl border bg-muted/40 p-3">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Check aria-hidden className="size-4 shrink-0" />
            <span role="status">{position === null ? MEETING_TEXT.sending : positionLabel(position)}</span>
          </p>
          {request.reply && (
            <p role="status" className="rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium break-words">
              {MEETING_TEXT.reply}: {request.reply}
            </p>
          )}
          {request.reason && (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {MEETING_TEXT.yourReason}: {request.reason}
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="outline" size="lg" className="h-11 flex-1" disabled={pending} onClick={open}>
              {MEETING_TEXT.edit}
            </Button>
            <Button variant="outline" size="lg" className="h-11 px-4" disabled={pending} onClick={cancel}>
              {MEETING_TEXT.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          size="lg"
          className="h-12 w-full gap-2 rounded-xl text-base"
          disabled={pending}
          onClick={open}
        >
          <CalendarClock aria-hidden className="size-5" />
          {MEETING_TEXT.request}
        </Button>
      )}

      {hint && request && !outcome && (
        <p role="status" className="text-xs text-muted-foreground">
          {hint.message}{" "}
          {hint.showInstallLink && (
            <Link href="/install" className="inline-flex min-h-11 items-center underline underline-offset-2">
              {WATCH_TEXT.installLink}
            </Link>
          )}
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
