"use client";

import { CalendarClock, Check } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MEETING_REASON_MAX_LENGTH,
  type MeetingCancelResult,
  type MyMeetingRequest,
} from "@/lib/presence-contract";
import { MEETING_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { ApiRequestError, apiJson } from "./api-client";
import {
  displayPosition,
  isReasonTooLong,
  meetingErrorMessage,
  positionLabel,
  reasonCounter,
  removeRequest,
  upsertRequest,
} from "./meeting-logic";

type Props = {
  targetId: string;
  request: MyMeetingRequest | undefined;
  // Optimistic list owned by the board (useMeetingRequests).
  setRequests: (updater: (prev: MyMeetingRequest[]) => MyMeetingRequest[]) => void;
  refetch: () => Promise<void>;
};

export function MeetingRequestButton({ targetId, request, setRequests, refetch }: Props) {
  const inputId = useId();
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const url = `/api/meeting/${encodeURIComponent(targetId)}`;
  const tooLong = isReasonTooLong(reason);

  function open() {
    setReason(request?.reason ?? "");
    setError(null);
    setEditing(true);
  }

  async function submit() {
    if (tooLong) return;
    const trimmed = reason.trim();
    const value = trimmed === "" ? null : trimmed;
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
      setRequests((prev) => [...removeRequest(prev, targetId), saved].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      void refetch();
    } catch (err) {
      setRequests((prev) => (snapshot ? upsertRequest(prev, targetId, snapshot.reason, snapshot.createdAt) : removeRequest(prev, targetId)));
      setError(meetingErrorMessage(err instanceof ApiRequestError ? err.status : undefined));
    } finally {
      setPending(false);
    }
  }

  async function cancel() {
    if (!request) return;
    const snapshot = request;
    setPending(true);
    setError(null);
    setRequests((prev) => removeRequest(prev, targetId));
    try {
      await apiJson<MeetingCancelResult>(url, { method: "DELETE" });
      void refetch();
    } catch {
      setRequests((prev) => [...removeRequest(prev, targetId), snapshot]);
      setError(MEETING_TEXT.error);
    } finally {
      setPending(false);
    }
  }

  const position = request ? displayPosition(request) : null;

  return (
    <div className="flex flex-col gap-2">
      {editing ? (
        <form
          className="flex flex-col gap-2 rounded-xl border bg-muted/40 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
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
          <div className="flex gap-2">
            <Button type="submit" size="lg" className="h-11 flex-1" disabled={pending || tooLong}>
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

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
