// Timer choice shared by the boss panel and the secretary controls.
import type { PresenceUpdateInput } from "@/lib/presence-contract";
import { timeToUntilIso } from "./presence-format";

export type Duration =
  | { kind: "none" }
  | { kind: "minutes"; minutes: number }
  | { kind: "until"; time: string };

export function sameDuration(a: Duration, b: Duration): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "minutes" && b.kind === "minutes") return a.minutes === b.minutes;
  return true;
}

export function toTimerFields(d: Duration): Pick<PresenceUpdateInput, "minutes" | "until"> {
  if (d.kind === "minutes") return { minutes: d.minutes };
  if (d.kind === "until" && d.time) return { until: timeToUntilIso(d.time) };
  return {};
}
