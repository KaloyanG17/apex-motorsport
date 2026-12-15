import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import type { LiveStreamEvent } from "@/contracts/live";
import { fail } from "@/server/api";
import { logger } from "@/server/logger";
import { getLatestSessionState, getSessionMeta, getSessionState, subscribeToSession } from "@/features/live/server";

const Query = z.object({ session: z.union([z.literal("latest"), z.string().regex(/^\d{1,7}$/)]).default("latest") });

const HEARTBEAT_MS = 15_000;
const enc = new TextEncoder();
/** Every event goes out as an unnamed SSE message whose data is a `LiveStreamEvent` JSON object. */
const frame = (ev: LiveStreamEvent) => enc.encode(`data: ${JSON.stringify(ev)}\n\n`);

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

/**
 * GET /api/live/stream?session=<key|latest> — Server-Sent Events of `LiveStreamEvent`.
 *  - Session NOT live: emits one `state` event and closes (clients fall back to polling / static view).
 *  - Session LIVE: subscribes to the shared in-process hub (one OpenF1 poller per session for all
 *    clients), forwards every `state`, sends `heartbeat` every 15 s, closes when the session stops being
 *    live, and unsubscribes on client abort.
 */
export async function GET(req: NextRequest) {
  await connection();
  const parsed = Query.safeParse({ session: req.nextUrl.searchParams.get("session") ?? undefined });
  if (!parsed.success) return fail("BAD_REQUEST", "Invalid session key");
  const key = parsed.data.session;

  let first: LiveStreamEvent;
  let liveSession: Awaited<ReturnType<typeof getSessionMeta>> = null;
  try {
    const state = key === "latest" ? await getLatestSessionState() : await getSessionState(key);
    first = { type: "state", data: state };
    if (state.mode === "LIVE") liveSession = await getSessionMeta(state.sessionKey);
  } catch (e) {
    logger.warn("live stream: initial state failed", { key, err: String(e) });
    first = { type: "error", message: "Live timing provider unavailable" };
  }

  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const send = (ev: LiveStreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(frame(ev));
        } catch {
          cleanup();
        }
      };
      controller.enqueue(enc.encode("retry: 5000\n\n"));
      send(first);
      if (!liveSession) {
        closed = true;
        controller.close();
        return;
      }
      const unsubscribe = subscribeToSession(liveSession, (ev) => {
        send(ev);
        if (ev.type === "state" && ev.data.mode !== "LIVE") cleanup();
      });
      const hb = setInterval(() => send({ type: "heartbeat", at: new Date().toISOString() }), HEARTBEAT_MS);
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(hb);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      req.signal.addEventListener("abort", () => cleanup(), { once: true });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
