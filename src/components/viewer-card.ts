// The boss panel loads its data once; the board (which holds the SSE stream) tells it
// when the viewer's own card changed (timer expiry, secretary, another device).
import type { PresenceCard } from "@/lib/presence-contract";

export const VIEWER_CARD_EVENT = "office-status:viewer-card";

export function cardSignature(card: PresenceCard): string {
  return JSON.stringify([card.updatedAt, card.status, card.note, card.until, card.hidden]);
}
