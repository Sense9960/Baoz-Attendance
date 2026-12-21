"use client";

import { useCallback, useEffect, useState } from "react";
import { Check } from "lucide-react";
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
      <div className="flex flex-col items-start gap-2 rounded-2xl border bg-card p-4" role="alert">
        <p className="text-sm text-destructive">{ME_TEXT.loadError}</p>
        <Button variant="outline" className="h-11 px-4" onClick={() => void load()}>
          {ME_TEXT.retry}
        </Button>
      </div>
    );
  }

  if (!me) return <div className="h-64 animate-pulse rounded-2xl bg-card/70" aria-busy="true"><span className="sr-only">{ME_TEXT.loading}</span></div>;

  const current = me.status;
  const noteDirty = note.trim() !== (me.note ?? "");

  const sectionClass = "flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm";
  const headingClass = "text-xs font-semibold uppercase tracking-wide text-muted-foreground";
  const chipClass =
    "inline-flex h-11 shrink-0 items-center justify-center rounded-full border px-4 text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";
  const fieldClass =
    "h-12 w-full rounded-xl border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="status-group" className={sectionClass}>
        <h2 id="status-group" className={headingClass}>
          {ME_TEXT.statusGroup}
        </h2>
        <div role="radiogroup" aria-labelledby="status-group" className="grid grid-cols-2 gap-2.5">
          {STATUS_VALUES.map((status) => {
            const active = current === status;
            const meta = STATUS_META[status];
            return (
              <button
                key={status}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={pending}
                onClick={() => void save({ status })}
                className={cn(
                  "relative flex min-h-16 items-center gap-3 rounded-xl border-2 px-3 text-left text-base font-medium transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                  status === "OFF" && "col-span-2",
                  active ? meta.tile : "border-border bg-background hover:bg-muted",
                )}
              >
                <span aria-hidden className={cn("size-3.5 shrink-0 rounded-full", meta.dot)} />
                <span className="leading-tight">{meta.label}</span>
                {active && <Check aria-hidden className="absolute right-2.5 top-2.5 size-4" />}
              </button>
            );
          })}
        </div>
      </section>

      <section className={sectionClass}>
        <h2 className={headingClass}>{ME_TEXT.durationGroup}</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label={ME_TEXT.durationGroup}>
          {CHIPS.map(({ label, duration: d }) => {
            const active = sameDuration(duration, d);
            return (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={pending}
                className={cn(chipClass, active ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}
                onClick={() => {
                  setDuration(d);
                  if (current) void save({ status: current, duration: d });
                }}
              >
                {label}
              </button>
            );
          })}
          <button
            type="button"
            role="radio"
            aria-checked={duration.kind === "until"}
            disabled={pending}
            className={cn(
              chipClass,
              duration.kind === "until" ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
            )}
            onClick={() => setDuration({ kind: "until", time: duration.kind === "until" ? duration.time : "" })}
          >
            {ME_TEXT.untilTime}
          </button>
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
              className="h-11 rounded-xl border border-input bg-background px-3"
            />
          </label>
        )}
      </section>

      <section className={sectionClass}>
        <label htmlFor="note" className={headingClass}>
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
          className={fieldClass}
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
            {note.length}/{NOTE_MAX_LENGTH}
          </span>
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-xl px-4"
            disabled={pending || !noteDirty || !current}
            onClick={() => current && void save({ status: current, note })}
          >
            {ME_TEXT.saveNote}
          </Button>
        </div>
      </section>

      <section className={cn(sectionClass, "flex-row items-center justify-between gap-4")}>
        <div className="flex flex-col gap-0.5">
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
          className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-input transition-colors duration-150 outline-none after:absolute after:left-0.5 after:top-0.5 after:size-6 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-150 checked:bg-primary checked:after:translate-x-5 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        />
      </section>

      <p className="px-1 text-sm text-muted-foreground">{ME_TEXT.watchers(me.watcherCount)}</p>

      <div aria-live="polite" className="min-h-5 px-1 text-sm">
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
