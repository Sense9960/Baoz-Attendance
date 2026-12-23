"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ME_TEXT } from "@/lib/ui-text";
import { type Duration, sameDuration } from "./duration";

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
};

// Chips row + time input. Expects a parent with p-4 (the row bleeds to its edges).
export function DurationPicker({ value, disabled, onChange }: Props) {
  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label={ME_TEXT.durationGroup}>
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
        <Label className="gap-3">
          {ME_TEXT.untilTimeLabel}
          <Input
            type="time"
            value={value.time}
            disabled={disabled}
            onChange={(e) => onChange({ kind: "until", time: e.target.value })}
            className="h-11 w-auto rounded-xl px-3"
          />
        </Label>
      )}
    </>
  );
}
