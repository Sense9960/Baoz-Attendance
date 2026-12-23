"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BOARD_TEXT, ME_TEXT } from "@/lib/ui-text";
import { type Duration, sameDuration } from "./duration";
import { formatUntil, timeToUntilIso } from "./presence-format";

const CHIPS: { label: string; duration: Duration }[] = [
  { label: ME_TEXT.noTimer, duration: { kind: "none" } },
  { label: ME_TEXT.minutes15, duration: { kind: "minutes", minutes: 15 } },
  { label: ME_TEXT.minutes30, duration: { kind: "minutes", minutes: 30 } },
  { label: ME_TEXT.hour1, duration: { kind: "minutes", minutes: 60 } },
];

const chipClass = "h-11 shrink-0 rounded-full px-4 text-sm font-medium";

type Props = {
  value: Duration;
  disabled: boolean;
  // Also called for "Tới giờ…" before a time is entered (time = "").
  onChange: (next: Duration) => void;
  // Given when the time is saved on its own: adds "Đặt giờ" (and Enter). Typing never saves.
  onSubmitTime?: () => void;
};

// Chips (wrapping, never cut off) + time input.
export function DurationPicker({ value, disabled, onChange, onSubmitTime }: Props) {
  const [missing, setMissing] = useState(false);

  function submitTime() {
    if (value.kind !== "until" || disabled) return;
    setMissing(!value.time);
    if (value.time) onSubmitTime?.();
  }

  return (
    <>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={ME_TEXT.durationGroup}>
        {CHIPS.map(({ label, duration }) => {
          const active = sameDuration(value, duration);
          return (
            <Button
              key={label}
              type="button"
              variant={active ? "default" : "outline"}
              role="radio"
              aria-checked={active}
              disabled={disabled}
              className={chipClass}
              onClick={() => onChange(duration)}
            >
              {label}
            </Button>
          );
        })}
        <Button
          type="button"
          variant={value.kind === "until" ? "default" : "outline"}
          role="radio"
          aria-checked={value.kind === "until"}
          disabled={disabled}
          className={chipClass}
          onClick={() => onChange({ kind: "until", time: value.kind === "until" ? value.time : "" })}
        >
          {ME_TEXT.untilTime}
        </Button>
      </div>
      {value.kind === "until" && (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <Label className="gap-3">
              {ME_TEXT.untilTimeLabel}
              <Input
                type="time"
                value={value.time}
                disabled={disabled}
                aria-invalid={missing && !value.time ? true : undefined}
                onChange={(e) => {
                  setMissing(false);
                  onChange({ kind: "until", time: e.target.value });
                }}
                onKeyDown={(e) => {
                  if (!onSubmitTime || e.key !== "Enter") return;
                  e.preventDefault();
                  submitTime();
                }}
                className="h-11 w-auto rounded-xl px-3"
              />
            </Label>
            {onSubmitTime && (
              <Button type="button" variant="outline" className="h-11 rounded-xl px-4" disabled={disabled} onClick={submitTime}>
                {ME_TEXT.setTime}
              </Button>
            )}
          </div>
          {missing && !value.time && (
            <p role="alert" className="text-sm text-destructive">
              {ME_TEXT.timeMissing}
            </p>
          )}
          {value.time && (
            <p className="text-sm text-muted-foreground">
              {BOARD_TEXT.until} {formatUntil(timeToUntilIso(value.time))}
            </p>
          )}
        </div>
      )}
    </>
  );
}
