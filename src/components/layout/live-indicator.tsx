"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useLiveStatus } from "./use-live-status";

/**
 * Broadcast-style "ON AIR" chip. Renders ONLY when the live provider confirms a session is LIVE —
 * never for historical/unavailable data (see ARCHITECTURE §2: never fabricate live state).
 */
export function LiveIndicator() {
  const live = useLiveStatus();
  const on = live?.mode === "LIVE";
  return (
    <AnimatePresence initial={false}>
      {on && (
        <motion.div
          key="live"
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 8 }}
          transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <Link
            href="/live"
            className="group flex h-6 items-center gap-2 border border-live/50 bg-live/10 pr-2 font-mono text-[10px] tracking-[0.18em] text-ink-1 uppercase hover:bg-live/20 focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="flex h-full items-center gap-1.5 bg-live px-1.5 font-bold text-white">
              <span className="h-1.5 w-1.5 animate-pulse bg-white" aria-hidden />
              Live
            </span>
            <span className="max-w-[22ch] truncate text-ink-2 group-hover:text-ink-1">
              {[live?.meetingName, live?.sessionName].filter(Boolean).join(" · ") || "Session in progress"}
            </span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
