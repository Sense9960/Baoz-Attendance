"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { PresenceCard } from "@/lib/presence-contract";
import { BOARD_TEXT } from "@/lib/ui-text";
import { apiJson } from "./api-client";
import { StatusCard } from "./StatusCard";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; cards: PresenceCard[] };

// Loads the board once via GET /api/presence. Realtime (SSE) is added in step 6.
export function PresenceBoard() {
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const cards = await apiJson<PresenceCard[]>("/api/presence");
      setState({ kind: "ready", cards });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.kind === "loading") {
    return <p className="text-sm text-muted-foreground">{BOARD_TEXT.loading}</p>;
  }

  if (state.kind === "error") {
    return (
      <div className="flex flex-col items-start gap-2" role="alert">
        <p className="text-sm text-destructive">{BOARD_TEXT.loadError}</p>
        <Button variant="outline" className="h-11 px-4" onClick={() => void load()}>
          {BOARD_TEXT.retry}
        </Button>
      </div>
    );
  }

  if (state.cards.length === 0) {
    return <p className="text-sm text-muted-foreground">{BOARD_TEXT.empty}</p>;
  }

  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      {state.cards.map((card) => (
        <StatusCard key={card.userId} card={card} />
      ))}
    </div>
  );
}
