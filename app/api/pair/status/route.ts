import { sessionPublicState } from "@/lib/pair-session";
import { checkAndRecord, clientIp } from "@/lib/rate-limit";

export async function GET(req: Request) {
  // Poll endpoint used by both A (waiting for B's claim) and B (fetching A's
  // init data + waiting for the finalize box). Rate-limited so it can't be
  // abused as an unauthenticated brute-force/enumeration oracle.
  const ip = clientIp(req);
  if (await checkAndRecord(ip, "pair_poll", 60)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }

  const url = new URL(req.url);
  return sessionPublicState(url.searchParams.get("locator"));
}
