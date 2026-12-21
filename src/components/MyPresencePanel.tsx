"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  NOTE_MAX_LENGTH,
  STATUS_VALUES,
  type MyPresence,
  type PresenceUpdateInput,
  type Status,
} from "@/lib/presence-contract";
import { STATUS_META } from "@/lib/status-meta";
import { ME_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { ApiRequestError, apiJson } from "./api-client";
import { timeToUntilIso } from "./presence-format";

type Duration =
  | { kind: "none" }
  | { kind: "minutes"; minutes: number }
  | { kind: "until"; time: string };

const CHIPS: { label: string; duration: Duration }[] = [
  { label: ME_TEXT.noTimer, duration: { kind: "none" } },
  { label: ME_TEXT.minutes15, duration: { kind: "minutes", minutes: 15 } },
  { label: ME_TEXT.minutes30, duration: { kind: "minutes", minutes: 30 } },
  { label: ME_TEXT.hour1, duration: { kind: "minutes", minutes: 60 } },
];

function sameDuration(a: Duration, b: Duration): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "minutes" && b.kind === "minutes") return a.minutes === b.minutes;
  return true;
}

function toTimerFields(d: Duration): Pick<PresenceUpdateInput, "minutes" | "until"> {
  if (d.kind === "minutes") return { minutes: d.minutes };
  if (d.kind === "until" && d.time) return { until: timeToUntilIso(d.time) };
  return {};
}

export function MyPresencePanel() {
  const [me, setMe] = useState<MyPresence | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [note, setNote] = useState("");
  const [duration, setDuration] = useState<Duration>({ kind: "none" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const data = await apiJson<MyPresence>("/api/presence/me");
      setMe(data);
      setNote(data.note ?? "");
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Optimistic: show the change at once, roll back when the request fails.
  async function save(patch: {
    status: Status;
    hidden?: boolean;
    duration?: Duration;
    note?: string;
  }) {
    if (!me || pending) return;
    const previous = me;
    const nextNote = patch.note ?? note;
    const nextHidden = patch.hidden ?? me.hidden;
    const nextDuration = patch.duration ?? duration;

    const body: PresenceUpdateInput = {
      status: patch.status,
      note: nextNote,
      hidden: nextHidden,
      ...toTimerFields(nextDuration),
    };

    setPending(true);
    setError(null);
    setMe({ ...me, status: patch.status, hidden: nextHidden });
    try {
      const saved = await apiJson<MyPresence>("/api/presence/me", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      setMe(saved);
      setNote(saved.note ?? "");
    } catch (err) {
      setMe(previous);
      setError(err instanceof ApiRequestError && err.status === 403 ? ME_TEXT.forbidden : ME_TEXT.saveError);
    } finally {
      setPending(false);
    }
  }

  if (loadFailed) {
    return (
      <div className="flex flex-col items-start gap-2" role="alert">
        <p className="text-sm text-destructive">{ME_TEXT.loadError}</p>
        <Button variant="outline" className="h-11 px-4" onClick={() => void load()}>
          {ME_TEXT.retry}
        </Button>
      </div>
    );
  }

  if (!me) return <p className="text-sm text-muted-foreground">{ME_TEXT.loading}</p>;

  const current = me.status;
  const noteDirty = note.trim() !== (me.note ?? "");

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="status-group" className="flex flex-col gap-3">
        <h2 id="status-group" className="sr-only">
          {ME_TEXT.statusGroup}
        </h2>
        <div role="radiogroup" aria-labelledby="status-group" className="flex flex-col gap-3">
          {STATUS_VALUES.map((status) => {
            const active = current === status;
            return (
              <Button
                key={status}
                type="button"
                role="radio"
                aria-checked={active}
                variant={active ? "default" : "outline"}
                disabled={pending}
                onClick={() => void save({ status })}
                className={cn(
                  "h-14 justify-start gap-3 px-4 text-base",
                  active && "ring-2 ring-ring ring-offset-2 ring-offset-background",
                )}
              >
                <span aria-hidden className={cn("size-3 shrink-0 rounded-full", STATUS_META[status].dot)} />
                {STATUS_META[status].label}
              </Button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">{ME_TEXT.durationGroup}</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label={ME_TEXT.durationGroup}>
          {CHIPS.map(({ label, duration: d }) => {
            const active = sameDuration(duration, d);
            return (
              <Button
                key={label}
                type="button"
                role="radio"
                aria-checked={active}
                variant={active ? "default" : "outline"}
                disabled={pending}
                className="h-11 shrink-0 rounded-full px-4"
                onClick={() => {
                  setDuration(d);
                  if (current) void save({ status: current, duration: d });
                }}
              >
                {label}
              </Button>
            );
          })}
          <Button
            type="button"
            role="radio"
            aria-checked={duration.kind === "until"}
            variant={duration.kind === "until" ? "default" : "outline"}
            disabled={pending}
            className="h-11 shrink-0 rounded-full px-4"
            onClick={() => setDuration({ kind: "until", time: duration.kind === "until" ? duration.time : "" })}
          >
            {ME_TEXT.untilTime}
          </Button>
        </div>
        {duration.kind === "until" && (
          <label className="flex items-center gap-3 text-sm">
            {ME_TEXT.untilTimeLabel}
            <input
              type="time"
              value={duration.time}
              disabled={pending}
              onChange={(e) => {
                const next: Duration = { kind: "until", time: e.target.value };
                setDuration(next);
                if (current && e.target.value) void save({ status: current, duration: next });
              }}
              className="h-11 rounded-lg border border-input bg-background px-3"
            />
          </label>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <label htmlFor="note" className="text-sm font-medium">
          {ME_TEXT.note}
        </label>
        <input
          id="note"
          type="text"
          value={note}
          maxLength={NOTE_MAX_LENGTH}
          placeholder={ME_TEXT.notePlaceholder}
          disabled={pending}
          onChange={(e) => setNote(e.target.value)}
          className="h-11 rounded-lg border border-input bg-background px-3"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {note.length}/{NOTE_MAX_LENGTH}
          </span>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-4"
            disabled={pending || !noteDirty || !current}
            onClick={() => current && void save({ status: current, note })}
          >
            {ME_TEXT.saveNote}
          </Button>
        </div>
      </section>

      <section className="flex items-start justify-between gap-4 rounded-xl border p-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="hidden-switch" className="text-base font-medium">
            {ME_TEXT.hiddenSwitch}
          </label>
          <p className="text-sm text-muted-foreground">{ME_TEXT.hiddenHint}</p>
        </div>
        <input
          id="hidden-switch"
          type="checkbox"
          role="switch"
          checked={me.hidden}
          disabled={pending || !current}
          onChange={(e) => current && void save({ status: current, hidden: e.target.checked })}
          className="size-6 shrink-0 accent-primary"
        />
      </section>

      <p className="text-sm text-muted-foreground">{ME_TEXT.watchers(me.watcherCount)}</p>

      <div aria-live="polite" className="min-h-5 text-sm">
        {pending && <span className="text-muted-foreground">{ME_TEXT.saving}</span>}
        {error && (
          <span role="alert" className="text-destructive">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
