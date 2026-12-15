"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/components/providers/fetch-json";

/**
 * Polls `GET /api/live/status` (Live Telemetry agent). Expected payload (ApiOk data):
 *   { mode: "LIVE" | "HISTORICAL" | "UNAVAILABLE"; meetingName?: string; sessionName?: string; sessionKey?: string }
 * A full `LiveSessionState` is also accepted. If the endpoint is missing (404) polling stops and the
 * indicator never renders. Returns null when unknown/unavailable.
 */
export interface LiveStatus {
  mode: "LIVE" | "HISTORICAL" | "UNAVAILABLE";
  meetingName: string | null;
  sessionName: string | null;
}

export function useLiveStatus(): LiveStatus | null {
  const q = useQuery({
    queryKey: ["live", "status"],
    queryFn: async ({ signal }): Promise<LiveStatus | "missing"> => {
      const r = await fetchApi<Record<string, unknown>>("/api/live/status", { signal });
      if (r.kind === "missing") return "missing";
      if (r.kind !== "ok" || !r.data) throw new Error("live status unavailable");
      const d = r.data;
      const mode = d.mode === "LIVE" || d.mode === "HISTORICAL" ? d.mode : "UNAVAILABLE";
      return {
        mode,
        meetingName: typeof d.meetingName === "string" ? d.meetingName : null,
        sessionName: typeof d.sessionName === "string" ? d.sessionName : null,
      };
    },
    staleTime: 15_000,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data === "missing") return false; // endpoint not shipped — stop polling
      if (query.state.status === "error") return 120_000;
      return data && data !== "missing" && data.mode === "LIVE" ? 20_000 : 60_000;
    },
    refetchIntervalInBackground: false,
  });
  return q.data && q.data !== "missing" ? q.data : null;
}
