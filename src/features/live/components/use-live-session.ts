"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { ApiResponse } from "@/contracts/common";
import type { LiveStreamEvent } from "@/contracts/live";
import type { LiveSessionView } from "../lib/types";

export type Connection = "streaming" | "reconnecting" | "polling" | "static";

async function fetchSession(key: string): Promise<LiveSessionView> {
  const res = await fetch(`/api/live/session?key=${encodeURIComponent(key)}`, { headers: { Accept: "application/json" } });
  const body = (await res.json()) as ApiResponse<LiveSessionView>;
  if (!body.ok) throw new Error(body.error.message);
  return body.data;
}

/** Is `now` near the session's scheduled window (where a refresh may reveal it going live)? */
function nearWindow(s: LiveSessionView): boolean {
  if (!s.insights) return false;
  const now = Date.now();
  return now >= Date.parse(s.insights.dateStart) - 30 * 60_000 && now <= Date.parse(s.insights.dateEnd) + 30 * 60_000;
}

/**
 * LIVE → EventSource on /api/live/stream with exponential backoff reconnection (1 s → 30 s).
 * Otherwise → TanStack Query (seeded with the server-rendered state); polls every 60 s only when the
 * session is within its scheduled window, else static.
 */
export function useLiveSession(initial: LiveSessionView) {
  const key = initial.sessionKey;
  const [streamed, setStreamed] = useState<LiveSessionView | null>(null);
  const [connection, setConnection] = useState<Connection>(initial.mode === "LIVE" ? "streaming" : "static");
  const [streamError, setStreamError] = useState<string | null>(null);
  const wantStream = (streamed ?? initial).mode === "LIVE";
  const attempts = useRef(0);

  useEffect(() => {
    if (!wantStream || typeof EventSource === "undefined") return;
    let es: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const open = () => {
      es = new EventSource(`/api/live/stream?session=${encodeURIComponent(key)}`);
      es.onopen = () => {
        attempts.current = 0;
        setConnection("streaming");
      };
      es.onmessage = (msg) => {
        let ev: LiveStreamEvent;
        try {
          ev = JSON.parse(msg.data) as LiveStreamEvent;
        } catch {
          return;
        }
        if (ev.type === "state") {
          setStreamed(ev.data);
          setStreamError(null);
          if (ev.data.mode !== "LIVE") {
            es?.close();
            setConnection("static");
          }
        } else if (ev.type === "error") setStreamError(ev.message);
      };
      es.onerror = () => {
        es?.close();
        if (disposed) return;
        setConnection("reconnecting");
        const delay = Math.min(30_000, 1000 * 2 ** attempts.current) + Math.random() * 500;
        attempts.current++;
        timer = setTimeout(open, delay);
      };
    };
    open();
    return () => {
      disposed = true;
      es?.close();
      if (timer) clearTimeout(timer);
    };
  }, [key, wantStream]);

  const query = useQuery({
    queryKey: ["live-session", key],
    queryFn: () => fetchSession(key),
    initialData: initial,
    initialDataUpdatedAt: Date.now(),
    enabled: !wantStream,
    staleTime: 30_000,
    refetchInterval: (q) => (q.state.data && nearWindow(q.state.data) ? 60_000 : false),
  });

  const state = wantStream ? (streamed ?? initial) : (query.data ?? streamed ?? initial);
  const effectiveConnection: Connection = wantStream ? connection : nearWindow(state) ? "polling" : "static";
  return { state, connection: effectiveConnection, error: streamError ?? (query.error ? query.error.message : null) };
}
