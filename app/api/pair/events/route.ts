import { eventStream } from "@/lib/events";
import { checkAndRecord, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// A session id is 16 random bytes, base64-encoded by the client.
const SID_RE = /^[A-Za-z0-9+/_-]{22}(==)?$/;

/**
 * Live pairing events ("claimed" for the device showing the code, "finalized"
 * for the one that entered it) as a Server-Sent Events stream.
 *
 * Unauthenticated, like the rest of pairing: neither side is a room member
 * yet. The topic is the 128-bit random sid, which can't be guessed or
 * enumerated, and everything sent on it is safe for anyone holding the sid
 * (see sessionPublicState in lib/pair-session.ts).
 */
export async function GET(req: Request) {
  const ip = clientIp(req);
  if (await checkAndRecord(ip, "pair_events", 20)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }

  const sid = new URL(req.url).searchParams.get("sid");
  if (!sid || !SID_RE.test(sid)) {
    return Response.json({ error: "Invalid sid" }, { status: 400 });
  }

  // Same topic string as pairTopic() builds from the stored sid.
  return eventStream(req, `pair:${sid}`);
}
