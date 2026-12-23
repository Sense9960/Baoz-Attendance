"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  STATUS_VALUES,
  type PresenceCard,
  type PresenceUpdateInput,
  type Status,
} from "@/lib/presence-contract";
import { STATUS_META } from "@/lib/status-meta";
import { ME_TEXT, SECRETARY_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { ApiRequestError, apiJson } from "./api-client";
import { type Duration, toTimerFields } from "./duration";
import { DurationPicker } from "./DurationPicker";

function errorMessage(err: unknown): string {
  if (!(err instanceof ApiRequestError)) return ME_TEXT.saveError;
  if (err.status === 404) return SECRETARY_TEXT.notBoss;
  if (err.status === 403) return ME_TEXT.forbidden;
  // 400: the server's own message; 0: no network.
  return err.status === 400 || err.status === 0 ? err.message : ME_TEXT.saveError;
}

// Secretary sets the boss's status. Never sends `hidden`; the board updates over SSE.
export function SecretaryControls({ card }: { card: PresenceCard }) {
  const [duration, setDuration] = useState<Duration>({ kind: "none" });
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(status: Status) {
    setPending(true);
    setSaved(false);
    setError(null);
    // `note` is left out on purpose: the server then keeps the boss's current note.
    const body: PresenceUpdateInput = { status, ...toTimerFields(duration) };
    try {
      await apiJson<PresenceCard>(`/api/presence/${encodeURIComponent(card.userId)}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4">
      <p className="text-sm font-medium">{SECRETARY_TEXT.title}</p>
      <DurationPicker value={duration} disabled={pending} onChange={setDuration} />
      <div role="radiogroup" aria-label={SECRETARY_TEXT.title} className="grid grid-cols-2 gap-2">
        {STATUS_VALUES.map((status) => {
          const active = card.status === status;
          const meta = STATUS_META[status];
          return (
            <Button
              key={status}
              type="button"
              variant="outline"
              role="radio"
              aria-checked={active}
              disabled={pending}
              onClick={() => void save(status)}
              className={cn(
                "h-auto min-h-12 justify-start gap-2 rounded-xl border-2 px-2.5 py-2 text-left",
                status === "OFF" && "col-span-2",
                active ? meta.tile : "border-border bg-background hover:bg-muted",
              )}
            >
              <span aria-hidden className={cn("size-3 shrink-0 rounded-full", meta.dot)} />
              <span className="whitespace-normal leading-tight">{meta.label}</span>
            </Button>
          );
        })}
      </div>
      <div aria-live="polite" className="min-h-5 text-sm">
        {pending && <span className="text-muted-foreground">{ME_TEXT.saving}</span>}
        {saved && <span className="text-muted-foreground">{SECRETARY_TEXT.saved}</span>}
        {error && (
          <span role="alert" className="text-destructive">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
