import { b64ToBuffer, getDb } from "@/lib/db";
import { isLocator, pairTopic, sessionPublicState } from "@/lib/pair-session";
import { checkAndRecord, clientIp } from "@/lib/rate-limit";
import { publish } from "@/lib/events";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (await checkAndRecord(ip, "pair_claim", 5)) {
    return Response.json({ error: "Too many attempts" }, { status: 429 });
  }

  let body: {
    locator?: unknown;
    deviceId?: unknown;
    msgB?: unknown;
    confirmationB?: unknown;
    deviceType?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const locator = body.locator;
  const deviceId = body.deviceId;
  const msgB = body.msgB;
  const confirmationB = body.confirmationB;
  const deviceType =
    body.deviceType === "phone" || body.deviceType === "computer"
      ? body.deviceType
      : "computer";

  if (
    !isLocator(locator) ||
    typeof deviceId !== "string" ||
    !UUID_RE.test(deviceId) ||
    typeof msgB !== "string" ||
    typeof confirmationB !== "string" ||
    // CPace Yb = 32 bytes (44 b64 chars); confirmation = 32-byte HMAC (44 chars).
    msgB.length > 64 ||
    confirmationB.length > 64
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  let msgBBytes: Buffer;
  let confirmationBBytes: Buffer;
  try {
    msgBBytes = b64ToBuffer(msgB);
    confirmationBBytes = b64ToBuffer(confirmationB);
  } catch {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  // Atomic single-claim: succeed only if unclaimed AND not expired. This is
  // what caps an attacker at one guess of the secret per session — a wrong
  // guess still consumes the claim, and A's confirmation check rejects it.
  let data: { room_id: string; sid: Buffer } | undefined;
  try {
    [data] = await getDb()<{ room_id: string; sid: Buffer }[]>`
      update pair_sessions
      set claimed_device_id = ${deviceId},
          msg_b = ${msgBBytes},
          confirmation_b = ${confirmationBBytes}
      where locator = ${locator}
        and claimed_device_id is null
        and expires_at > now()
      returning room_id, sid`;
  } catch (e) {
    console.error("pair claim failed", e);
  }

  if (!data) {
    // Generic response — do not distinguish wrong / expired / already-claimed.
    return Response.json({ error: "Invalid or expired code" }, { status: 404 });
  }

  // Notify Device A so it can verify B's confirmation and deliver the box.
  publish(pairTopic(data.sid), "claimed", {
    claimedDeviceId: deviceId,
    msgB,
    confirmationB,
    claimedDeviceType: deviceType,
  });

  return Response.json({ roomId: data.room_id });
}

export async function GET(req: Request) {
  const ip = clientIp(req);
  if (await checkAndRecord(ip, "pair_poll", 60)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }
  const url = new URL(req.url);
  return sessionPublicState(url.searchParams.get("locator"));
}
