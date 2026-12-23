"use client";

import { useCallback, useState } from "react";
import type { MyMeetingRequests, MyMeetingRequest } from "@/lib/presence-contract";
import { apiJson } from "./api-client";
import { useMeetingRefetch } from "./useMeetingRefetch";

// The signed-in user's own pending "Xin gặp" requests (GET /api/meeting).
export function useMeetingRequests() {
  const [requests, setRequests] = useState<MyMeetingRequest[]>([]);
  // Until the first answer we do not know what was already asked.
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const refetch = useCallback(async () => {
    try {
      const data = await apiJson<MyMeetingRequests>("/api/meeting");
      setRequests(data.requests);
      setLoaded(true);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
      // keep the last known list; the next poll retries
    }
  }, []);

  useMeetingRefetch(refetch);

  return { requests, setRequests, refetch, loaded, loadFailed };
}
