import { b64ToBuffer, getDb } from "@/lib/db";
import { checkAndRecord, clientIp } from "@/lib/rate-limit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DevicePayload {
  deviceId?: unknown;
  deviceType?: unknown;
  publicKey?: unknown;
  ephemeralPubkey?: unknown;
  wrapIv?: unknown;
  wrappedRoomKey?: unknown;
  authToken?: unknown;
}

function normalizeDeviceType(t: unknown): string {
  return t === "phone" || t === "computer" ? t : "computer";
}

function isString(x: unknown): x is string {
  return typeof x === "string";
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (await checkAndRecord(ip, "rooms_create", 10)) {
    return Response.json({ error: "Rate limit" }, { status: 429 });
  }

  let body: { roomId?: unknown; device?: DevicePayload };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const roomId = body.roomId;
  if (!isString(roomId) || !UUID_RE.test(roomId)) {
    return Response.json({ error: "roomId must be a UUID" }, { status: 400 });
  }

  const d = body.device;
  if (
    !d ||
    !isString(d.deviceId) ||
    !UUID_RE.test(d.deviceId) ||
    !isString(d.publicKey) ||
    !isString(d.ephemeralPubkey) ||
    !isString(d.wrapIv) ||
    !isString(d.wrappedRoomKey) ||
    !isString(d.authToken) ||
    d.authToken.length > 64
  ) {
    return Response.json(
      { error: "device payload required" },
      { status: 400 },
    );
  }

  let publicKey: Buffer;
  let ephemeralPubkey: Buffer;
  let wrapIv: Buffer;
  let wrappedRoomKey: Buffer;
  let authToken: Buffer;
  try {
    publicKey = b64ToBuffer(d.publicKey);
    ephemeralPubkey = b64ToBuffer(d.ephemeralPubkey);
    wrapIv = b64ToBuffer(d.wrapIv);
    wrappedRoomKey = b64ToBuffer(d.wrappedRoomKey);
    authToken = b64ToBuffer(d.authToken);
  } catch {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const deviceId = d.deviceId;
  const deviceType = normalizeDeviceType(d.deviceType);

  // Room and its first device land together or not at all.
  try {
    await getDb().begin(async (tx) => {
      await tx`insert into rooms (id) values (${roomId})`;
      await tx`
        insert into room_devices (
          room_id, device_id, device_type, public_key, ephemeral_pubkey,
          wrap_iv, wrapped_room_key, added_by_device_id, auth_token
        ) values (
          ${roomId}, ${deviceId}, ${deviceType}, ${publicKey}, ${ephemeralPubkey},
          ${wrapIv}, ${wrappedRoomKey}, ${deviceId}, ${authToken}
        )`;
    });
  } catch (e) {
    console.error("create room failed", e);
    return Response.json(
      { error: "Couldn't create room" },
      { status: 500 },
    );
  }

  return Response.json({ roomId });
}
