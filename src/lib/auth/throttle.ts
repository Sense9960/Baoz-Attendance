// Fixed-window attempt counter against password guessing. In memory: the app runs as one
// Node process (same limit as lib/bus.ts), and a restart only resets the counters.
export type Throttle = {
  // Counts one attempt; false = over the limit, reject without checking the password.
  take: (key: string, now?: number) => boolean;
  // Un-counts one attempt (it was successful).
  refund: (key: string) => void;
  clear: (key: string) => void;
};

type Entry = { count: number; resetAt: number };

const MAX_KEYS = 10_000;

export function createThrottle({ limit, windowMs }: { limit: number; windowMs: number }): Throttle {
  const entries = new Map<string, Entry>();

  function prune(now: number): void {
    for (const [key, entry] of entries) if (entry.resetAt <= now) entries.delete(key);
    // Still full of live keys (a flood): drop the oldest, so memory stays bounded.
    for (const key of entries.keys()) {
      if (entries.size < MAX_KEYS) break;
      entries.delete(key);
    }
  }

  return {
    // Counting before the slow bcrypt check means parallel guesses cannot slip through.
    take(key, now = Date.now()) {
      const entry = entries.get(key);
      if (!entry || entry.resetAt <= now) {
        if (entries.size >= MAX_KEYS) prune(now);
        entries.set(key, { count: 1, resetAt: now + windowMs });
        return limit >= 1;
      }
      if (entry.count >= limit) return false;
      entry.count++;
      return true;
    },
    refund(key) {
      const entry = entries.get(key);
      if (entry && entry.count > 0) entry.count--;
    },
    clear(key) {
      entries.delete(key);
    },
  };
}
