"use client";

import { useCallback, useState } from "react";
import type { MeetingQueue, MeetingQueueItem } from "@/lib/presence-contract";
import { apiJson } from "./api-client";
import { useMeetingRefetch } from "./useMeetingRefetch";

// The boss/admin's own queue (GET /api/meeting/queue).
export function useMeetingQueue() {
  const [items, setItems] = useState<MeetingQueueItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const refetch = useCallback(async () => {
    try {
      const data = await apiJson<MeetingQueue>("/api/meeting/queue");
      setItems(data.items);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoaded(true);
    }
  }, []);

  useMeetingRefetch(refetch);

  return { items, setItems, loaded, loadFailed, refetch };
}
