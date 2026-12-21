"use client";

import { useCallback, useState } from "react";
import type { MyMeetingRequests, MyMeetingRequest } from "@/lib/presence-contract";
import { apiJson } from "./api-client";
import { useMeetingRefetch } from "./useMeetingRefetch";

// The signed-in user's own pending "Xin gặp" requests (GET /api/meeting).
export function useMeetingRequests() {
  const [requests, setRequests] = useState<MyMeetingRequest[]>([]);

  const refetch = useCallback(async () => {
    try {
      const data = await apiJson<MyMeetingRequests>("/api/meeting");
      setRequests(data.requests);
    } catch {
      // keep the last known list; the next poll retries
    }
  }, []);

  useMeetingRefetch(refetch);

  return { requests, setRequests, refetch };
}
