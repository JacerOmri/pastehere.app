import { b64ToBuffer, getDb, pgCode } from "@/lib/db";
import { checkAndRecord, clientIp } from "@/lib/rate-limit";
import { requireRoomMember } from "@/lib/auth";
import { PAIRING_LOCATOR_LENGTH, randomDigits } from "@/lib/crypto/random";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Long enough to read and type a 9-digit code. Safe to be generous: CPace
// gives an attacker exactly one online guess per session regardless of TTL.
const TTL_SEC = 90;
// 10^3 locators; live sessions at any moment are a handful. If every pick
// collides this many times the space is exhausted (or under attack) — fail.
const LOCATOR_ATTEMPTS = 12;

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (await checkAndRecord(ip, "pair_init", 10)) {
    return Response.json({ error: "Rate limit" }, { status: 429 });
  }

  let body: {
    roomId?: unknown;
    initiatorDeviceId?: unknown;
    sid?: unknown;
    msgA?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const roomId = body.roomId;
  const initiator = body.initiatorDeviceId;
  const sid = body.sid;
  const msgA = body.msgA;

  if (
    typeof roomId !== "string" ||
    !UUID_RE.test(roomId) ||
    typeof initiator !== "string" ||
    !UUID_RE.test(initiator) ||
    typeof sid !== "string" ||
    typeof msgA !== "string"
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  // CPace messages are fixed-size: sid = 16 bytes, msgA (Ya) = 32 bytes.
  // base64 lengths: 16B -> 24 chars, 32B -> 44 chars.
  if (sid.length > 64 || msgA.length > 64) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  let sidBytes: Buffer;
  let msgABytes: Buffer;
  try {
    sidBytes = b64ToBuffer(sid);
    msgABytes = b64ToBuffer(msgA);
  } catch {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  // Only a current room member can start a pairing session for that
  // room, and the named initiator must match the authenticated device.
  const auth = await requireRoomMember(req, roomId);
  if (auth instanceof Response) return auth;
  if (auth.deviceId !== initiator) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getDb();

  try {
    // Self-heal: one logical pairing session per (room, initiator). Drop any
    // unclaimed prior rows from this initiator for this room — covers normal
    // reroll plus zombie rows from HMR / StrictMode double-mount. Claimed
    // sessions are left intact so finalize can still complete.
    await sql`
      delete from pair_sessions
      where room_id = ${roomId}
        and initiator_device_id = ${initiator}
        and claimed_device_id is null`;

    // Assign a locator: the public "ticket number" part of the code (the first
    // digits). It must be unique among live sessions and must carry no
    // information about the secret, which the client picks and never sends.
    // Plain insert, never upsert — an upsert would overwrite a colliding session.
    const expiresAt = new Date(Date.now() + TTL_SEC * 1000);
    for (let i = 0; i < LOCATOR_ATTEMPTS; i++) {
      const locator = randomDigits(PAIRING_LOCATOR_LENGTH);

      // An expired row may still hold this locator until the background sweep
      // (lib/startup.ts, every 5 min) runs; free it.
      await sql`
        delete from pair_sessions
        where locator = ${locator} and expires_at < now()`;

      try {
        await sql`
          insert into pair_sessions (
            locator, room_id, initiator_device_id, sid, msg_a, expires_at
          ) values (
            ${locator}, ${roomId}, ${initiator}, ${sidBytes}, ${msgABytes}, ${expiresAt}
          )`;
        return Response.json({ ttl: TTL_SEC, locator });
      } catch (e) {
        // 23505 = unique_violation: locator taken by a live session — pick another.
        if (pgCode(e) !== "23505") throw e;
      }
    }
  } catch (e) {
    console.error("pair init failed", e);
    return Response.json({ error: "Couldn't start pairing" }, { status: 500 });
  }

  console.error("pair init: no free locator after retries");
  return Response.json(
    { error: "Pairing is busy, please try again" },
    { status: 503 },
  );
}
