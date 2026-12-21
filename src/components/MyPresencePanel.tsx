"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
import { shortcutKeyFor, statusFromShortcut } from "./status-shortcuts";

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

  // Keys 1–5 switch status (same order as the buttons). The ref keeps the listener
  // on the latest `save` without re-subscribing on every render.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const status = statusFromShortcut(e);
      if (!status) return;
      e.preventDefault();
      void saveRef.current({ status });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (loadFailed) {
    return (
      <Alert variant="destructive" className="flex flex-col items-start gap-2 rounded-2xl p-4">
        <AlertDescription className="text-destructive">{ME_TEXT.loadError}</AlertDescription>
        <Button variant="outline" className="h-11 px-4" onClick={() => void load()}>
          {ME_TEXT.retry}
        </Button>
      </Alert>
    );
  }

  if (!me) {
    return (
      <Skeleton className="h-64 rounded-2xl" aria-busy="true">
        <span className="sr-only">{ME_TEXT.loading}</span>
      </Skeleton>
    );
  }

  const current = me.status;
  const noteDirty = note.trim() !== (me.note ?? "");

  const sectionClass = "gap-3 rounded-2xl p-4 shadow-sm";
  const headingClass = "text-xs font-semibold uppercase tracking-wide text-muted-foreground";
  const chipClass = "h-11 shrink-0 rounded-full px-4 text-sm font-medium";

  return (
    <div className="flex flex-col gap-4">
      <Card role="group" aria-labelledby="status-group" className={sectionClass}>
        <h2 id="status-group" className={headingClass}>
          {ME_TEXT.statusGroup}
        </h2>
        <div role="radiogroup" aria-labelledby="status-group" className="grid grid-cols-2 gap-2.5">
          {STATUS_VALUES.map((status) => {
            const active = current === status;
            const meta = STATUS_META[status];
            return (
              <Button
                key={status}
                type="button"
                variant="outline"
                role="radio"
                aria-checked={active}
                aria-keyshortcuts={shortcutKeyFor(status)}
                disabled={pending}
                onClick={() => void save({ status })}
                className={cn(
                  "relative h-auto min-h-16 justify-start gap-3 rounded-xl border-2 px-3 text-left text-base font-medium",
                  status === "OFF" && "col-span-2",
                  active ? meta.tile : "border-border bg-background hover:bg-muted",
                )}
              >
                <span aria-hidden className={cn("size-3.5 shrink-0 rounded-full", meta.dot)} />
                <span className="whitespace-normal leading-tight">{meta.label}</span>
                <kbd
                  aria-hidden
                  className="ml-auto hidden rounded border border-current/30 px-1.5 font-mono text-xs opacity-60 pointer-fine:inline"
                >
                  {shortcutKeyFor(status)}
                </kbd>
                {active && <Check aria-hidden className="absolute right-2.5 top-2.5 size-4" />}
              </Button>
            );
          })}
        </div>
      </Card>

      <Card className={sectionClass}>
        <h2 className={headingClass}>{ME_TEXT.durationGroup}</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label={ME_TEXT.durationGroup}>
          {CHIPS.map(({ label, duration: d }) => {
            const active = sameDuration(duration, d);
            return (
              <Button
                key={label}
                type="button"
                variant={active ? "default" : "outline"}
                role="radio"
                aria-checked={active}
                disabled={pending}
                className={chipClass}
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
            variant={duration.kind === "until" ? "default" : "outline"}
            role="radio"
            aria-checked={duration.kind === "until"}
            disabled={pending}
            className={chipClass}
            onClick={() => setDuration({ kind: "until", time: duration.kind === "until" ? duration.time : "" })}
          >
            {ME_TEXT.untilTime}
          </Button>
        </div>
        {duration.kind === "until" && (
          <Label className="gap-3">
            {ME_TEXT.untilTimeLabel}
            <Input
              type="time"
              value={duration.time}
              disabled={pending}
              onChange={(e) => {
                const next: Duration = { kind: "until", time: e.target.value };
                setDuration(next);
                if (current && e.target.value) void save({ status: current, duration: next });
              }}
              className="h-11 w-auto rounded-xl px-3"
            />
          </Label>
        )}
      </Card>

      <Card className={sectionClass}>
        <Label htmlFor="note" className={headingClass}>
          {ME_TEXT.note}
        </Label>
        <Input
          id="note"
          type="text"
          value={note}
          maxLength={NOTE_MAX_LENGTH}
          placeholder={ME_TEXT.notePlaceholder}
          disabled={pending}
          onChange={(e) => setNote(e.target.value)}
          className="h-12 rounded-xl px-3"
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
      </Card>

      <Card className={cn(sectionClass, "flex-row items-center justify-between gap-4")}>
        <div className="flex flex-col gap-0.5">
          <Label id="hidden-switch-label" className="text-base">
            {ME_TEXT.hiddenSwitch}
          </Label>
          <p id="hidden-switch-hint" className="text-sm text-muted-foreground">
            {ME_TEXT.hiddenHint}
          </p>
        </div>
        <Switch
          aria-labelledby="hidden-switch-label"
          aria-describedby="hidden-switch-hint"
          checked={me.hidden}
          disabled={pending || !current}
          onCheckedChange={(checked) => current && void save({ status: current, hidden: checked })}
          className="after:-inset-y-4"
        />
      </Card>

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
