// Client side of the server's event streams (lib/events.ts). Uses fetch rather
// than EventSource so the request can carry the room-token headers instead of
// putting a credential in the URL.

/**
 * Incremental parser for the subset of Server-Sent Events our server emits:
 * `event:` + single-line `data:` (JSON) records separated by a blank line, and
 * `:` comment lines (heartbeats), which are skipped. Feed it decoded chunks as
 * they arrive; records split across chunks are handled.
 */
export function createSseParser(
  onEvent: (event: string, data: unknown) => void,
): (chunk: string) => void {
  let buffer = "";
  return (chunk) => {
    buffer += chunk;
    let end: number;
    while ((end = buffer.indexOf("\n\n")) !== -1) {
      const record = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      let event = "message";
      let data: string | null = null;
      for (const line of record.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data = line.slice(5).trim();
      }
      if (data === null) continue; // comment-only record
      try {
        onEvent(event, JSON.parse(data));
      } catch {
        /* malformed record: drop it */
      }
    }
  };
}

interface EventStreamOptions {
  /** Extra request headers, resolved before every (re)connect. */
  headers?: () => Promise<Record<string, string>>;
  onEvent: (event: string, data: unknown) => void;
  /**
   * The server refused the stream for good (401/403/404). No reconnect follows.
   */
  onRejected?: (status: number) => void;
}

const RETRY_MIN_MS = 1_000;
const RETRY_MAX_MS = 15_000;
// The server sends a heartbeat every 25s. Two missed means the connection is
// dead even if the socket hasn't noticed (mobile networks, sleeping laptops).
const STALL_MS = 60_000;

/**
 * Hold an event stream open, reconnecting with backoff until closed. The
 * server's `ready` event is passed to onEvent like any other, on the first
 * connect and again after every reconnect.
 */
export function openEventStream(url: string, opts: EventStreamOptions): () => void {
  let closed = false;
  let attempt: AbortController | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryMs = RETRY_MIN_MS;

  const scheduleRetry = () => {
    if (closed) return;
    // Jitter so devices dropped together (a deploy) don't reconnect in step.
    const delay = retryMs * (0.5 + Math.random() / 2);
    retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
    retryTimer = setTimeout(connect, delay);
  };

  const connect = async () => {
    retryTimer = null;
    if (closed) return;
    const ctrl = (attempt = new AbortController());
    let stall: ReturnType<typeof setTimeout> | null = null;
    const armStall = () => {
      if (stall) clearTimeout(stall);
      stall = setTimeout(() => ctrl.abort(), STALL_MS);
    };

    try {
      const res = await fetch(url, {
        headers: { accept: "text/event-stream", ...(await opts.headers?.()) },
        cache: "no-store",
        signal: ctrl.signal,
      });
      if (res.status === 401 || res.status === 403 || res.status === 404) {
        closed = true;
        opts.onRejected?.(res.status);
        return;
      }
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const parse = createSseParser((event, data) => {
        if (closed) return;
        if (event === "ready") retryMs = RETRY_MIN_MS;
        opts.onEvent(event, data);
      });
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      armStall();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        armStall();
        parse(decoder.decode(value, { stream: true }));
      }
    } catch {
      /* network error, stall abort or close(): fall through to retry */
    } finally {
      if (stall) clearTimeout(stall);
    }
    scheduleRetry();
  };

  // A backgrounded tab's stream is often dead by the time it is shown again;
  // don't sit out the rest of a backoff delay.
  const onVisible = () => {
    if (document.visibilityState !== "visible" || !retryTimer) return;
    clearTimeout(retryTimer);
    void connect();
  };
  document.addEventListener("visibilitychange", onVisible);

  void connect();

  return () => {
    closed = true;
    document.removeEventListener("visibilitychange", onVisible);
    if (retryTimer) clearTimeout(retryTimer);
    attempt?.abort();
  };
}
