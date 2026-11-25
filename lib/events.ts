// Live updates, pushed from this server to connected devices over
// Server-Sent Events. Route handlers publish() after a write; each open
// stream is a subscriber on one topic.
//
// The hub is in-process: the app runs as a single Node server (see
// Dockerfile). Delivery is best-effort with no replay, so clients refetch on
// every (re)connect — see lib/realtime.ts.

type Listener = (event: string, payload: unknown) => void;

// Stored on globalThis because the bundler may give each route its own copy of
// this module, and a publish in one route has to reach streams opened by
// another. Also survives dev hot reloads.
const hubKey = Symbol.for("pastehere.events.hub");
const hub = ((globalThis as Record<symbol, unknown>)[hubKey] ??= new Map()) as Map<
  string,
  Set<Listener>
>;

// Open streams allowed per topic. A room has a handful of devices and a
// pairing session has two parties; this just bounds what one topic can hold.
const MAX_STREAMS_PER_TOPIC = 32;
// Comment line sent on idle streams so proxies don't time them out and the
// client can tell a dead connection from a quiet one.
const HEARTBEAT_MS = 25_000;

export function roomTopic(roomId: string): string {
  return `room:${roomId}`;
}

/** Fan an event out to every stream open on `topic`. Never throws. */
export function publish(topic: string, event: string, payload: unknown): void {
  const listeners = hub.get(topic);
  if (!listeners) return;
  for (const l of [...listeners]) {
    try {
      l(event, payload);
    } catch (e) {
      console.warn("events: listener failed", e);
    }
  }
}

function subscribe(topic: string, listener: Listener): () => void {
  let listeners = hub.get(topic);
  if (!listeners) hub.set(topic, (listeners = new Set()));
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && hub.get(topic) === listeners) hub.delete(topic);
  };
}

/**
 * An SSE response streaming `topic` until the client disconnects. Opens with a
 * `ready` event once the subscription is live, so the client knows that
 * anything published from here on will reach it.
 *
 * `skip` drops events this particular stream shouldn't see; `closeAfter` ends
 * the stream right after delivering one (e.g. the event telling this device it
 * was unpaired).
 */
export function eventStream(
  req: Request,
  topic: string,
  opts: {
    skip?: (event: string, payload: unknown) => boolean;
    closeAfter?: (event: string, payload: unknown) => boolean;
  } = {},
): Response {
  if ((hub.get(topic)?.size ?? 0) >= MAX_STREAMS_PER_TOPIC) {
    return Response.json({ error: "Too many connections" }, { status: 429 });
  }

  const encoder = new TextEncoder();
  let close: () => void = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const write = (chunk: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          close();
        }
      };

      const unsubscribe = subscribe(topic, (event, payload) => {
        if (opts.skip?.(event, payload)) return;
        write(`event: ${event}\ndata: ${JSON.stringify(payload ?? null)}\n\n`);
        if (opts.closeAfter?.(event, payload)) close();
      });
      const heartbeat = setInterval(() => write(": ping\n\n"), HEARTBEAT_MS);

      close = () => {
        if (!open) return;
        open = false;
        clearInterval(heartbeat);
        unsubscribe();
        req.signal.removeEventListener("abort", close);
        try {
          controller.close();
        } catch {
          /* already closed by the client */
        }
      };
      req.signal.addEventListener("abort", close);

      write("event: ready\ndata: null\n\n");
    },
    cancel() {
      close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      // no-transform keeps compression middleware and proxies from buffering.
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
