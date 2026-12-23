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
import { COMMON_TEXT, ME_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { ApiRequestError, apiJson } from "./api-client";
import { type Duration, toTimerFields } from "./duration";
import { noteForSave } from "./note-logic";
import { DurationPicker } from "./DurationPicker";
import { presenceSummary } from "./presence-format";
import { shortcutKeyFor, statusFromShortcut } from "./status-shortcuts";
import { VIEWER_CARD_EVENT } from "./viewer-card";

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

  // Latest values for the refresh listener; `saveSeq` drops a refresh overtaken by a save.
  const latest = useRef({ me, note, pending });
  latest.current = { me, note, pending };
  const saveSeq = useRef(0);

  // My card changed elsewhere (timer expired, secretary, another device): reload quietly.
  useEffect(() => {
    async function refresh() {
      if (latest.current.pending) return; // the save response is authoritative
      const seq = saveSeq.current;
      try {
        const data = await apiJson<MyPresence>("/api/presence/me");
        const { me: before, note: draft } = latest.current;
        if (seq !== saveSeq.current) return;
        setMe(data);
        if (draft.trim() === (before?.note ?? "")) setNote(data.note ?? ""); // keep a typed draft
        if (before?.until && !data.until) setDuration({ kind: "none" });
      } catch {
        // keep what is shown; the next change or tab focus retries
      }
    }
    const onChange = () => void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener(VIEWER_CARD_EVENT, onChange);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(VIEWER_CARD_EVENT, onChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Optimistic: show the change at once, roll back when the request fails.
  async function save(patch: {
    status: Status;
    hidden?: boolean;
    duration?: Duration;
    note?: string;
  }) {
    if (!me || pending) return;
    const previous = me;
    const nextNote =
      patch.note ?? noteForSave({ status: me.status, nextStatus: patch.status, saved: me.note ?? "", draft: note });
    const nextHidden = patch.hidden ?? me.hidden;
    const nextDuration = patch.duration ?? duration;

    const body: PresenceUpdateInput = {
      status: patch.status,
      note: nextNote,
      hidden: nextHidden,
      ...toTimerFields(nextDuration),
    };

    saveSeq.current += 1;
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
      const status = err instanceof ApiRequestError ? err.status : undefined;
      setError(status === 0 ? COMMON_TEXT.offline : status === 403 ? ME_TEXT.forbidden : ME_TEXT.saveError);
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

  return (
    <div className="flex flex-col gap-4">
      {current && (
        <div className="flex flex-col gap-0.5 px-1">
          <p className="flex items-center gap-2 text-lg font-semibold">
            <span aria-hidden className={cn("size-3 shrink-0 rounded-full", STATUS_META[current].dot)} />
            {presenceSummary(current, me.until)}
          </p>
          {me.hidden && <p className="text-sm font-medium text-destructive">{ME_TEXT.summaryHidden}</p>}
        </div>
      )}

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
                  "relative h-auto min-h-16 justify-start gap-2 rounded-xl border-2 px-2.5 py-2 text-left text-base font-medium",
                  status === "OFF" && "col-span-2",
                  active ? meta.tile : "border-border bg-background hover:bg-muted",
                )}
              >
                <span aria-hidden className={cn("size-3.5 shrink-0 rounded-full", meta.dot)} />
                <span className="min-w-0 whitespace-normal leading-tight">{meta.label}</span>
                {/* One corner slot, out of the flow so the label keeps its width: ✓ or the shortcut key. */}
                {active ? (
                  <Check aria-hidden className="absolute top-1 right-1 size-3.5" />
                ) : (
                  <kbd
                    aria-hidden
                    className="absolute top-1 right-1 hidden rounded border border-current/30 px-1 font-mono text-[10px] leading-3 opacity-60 pointer-fine:inline"
                  >
                    {shortcutKeyFor(status)}
                  </kbd>
                )}
              </Button>
            );
          })}
        </div>
      </Card>

      <Card className={sectionClass}>
        <h2 className={headingClass}>{ME_TEXT.durationGroup}</h2>
        <DurationPicker
          value={duration}
          disabled={pending}
          onSubmitTime={() => current && void save({ status: current })}
          onChange={(next) => {
            setDuration(next);
            // A typed time is saved by "Đặt giờ" only, not on every keystroke.
            if (current && next.kind !== "until") void save({ status: current, duration: next });
          }}
        />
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
