import { getDb } from "@/lib/db";
import { checkAndRecord, clientIp } from "@/lib/rate-limit";
import { requireRoomMember } from "@/lib/auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (await checkAndRecord(ip, "pair_cancel", 20)) {
    return Response.json({ error: "Rate limit" }, { status: 429 });
  }

  let body: { roomId?: unknown; initiatorDeviceId?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const roomId = body.roomId;
  const initiator = body.initiatorDeviceId;

  if (
    typeof roomId !== "string" ||
    !UUID_RE.test(roomId) ||
    typeof initiator !== "string" ||
    !UUID_RE.test(initiator)
  ) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  // The caller must be a member of the room AND be the named initiator.
  // Otherwise anyone with the two UUIDs could cancel any unclaimed session.
  const auth = await requireRoomMember(req, roomId);
  if (auth instanceof Response) return auth;
  if (auth.deviceId !== initiator) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only revoke unclaimed sessions — a session that's been claimed is already
  // in the finalize handshake, and the initiator wrapping the key shouldn't
  // be racing with this delete.
  try {
    await getDb()`
      delete from pair_sessions
      where room_id = ${roomId}
        and initiator_device_id = ${initiator}
        and claimed_device_id is null`;
  } catch (e) {
    console.warn("pair cancel failed", e);
  }

  return Response.json({ ok: true });
}
