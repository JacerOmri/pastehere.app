import "server-only";
import { timingSafeEqual } from "node:crypto";
import { b64ToBuffer, getDb } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RoomMember {
  deviceId: string;
}

function unauthorized(): Response {
  return Response.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401 });
}

/**
 * Verify the caller is a member of `roomId` by matching the
 * (x-device-id, x-room-token) headers against `room_devices.auth_token`.
 * Returns either the verified deviceId or a Response the route should return.
 *
 * This is the membership gate: room destruction, device unpair, message I/O,
 * device enumeration, storage reads all go through this gate.
 */
export async function requireRoomMember(
  req: Request,
  roomId: string,
): Promise<RoomMember | Response> {
  if (!UUID_RE.test(roomId)) {
    return Response.json({ error: "Invalid roomId" }, { status: 400 });
  }

  const deviceId = req.headers.get("x-device-id");
  const tokenB64 = req.headers.get("x-room-token");
  if (!deviceId || !UUID_RE.test(deviceId) || !tokenB64) {
    return unauthorized();
  }

  let provided: Buffer;
  try {
    provided = b64ToBuffer(tokenB64);
  } catch {
    return unauthorized();
  }

  let stored: Buffer | undefined;
  try {
    const rows = await getDb()<{ auth_token: Buffer }[]>`
      select auth_token from room_devices
      where room_id = ${roomId} and device_id = ${deviceId}`;
    stored = rows[0]?.auth_token;
  } catch (e) {
    console.error("auth lookup failed", e);
    return unauthorized();
  }

  // timingSafeEqual needs equal lengths; tokens are a fixed 32 bytes, so a
  // length mismatch reveals nothing a valid client doesn't already know.
  if (!stored || stored.length !== provided.length) return unauthorized();
  if (!timingSafeEqual(stored, provided)) return unauthorized();

  return { deviceId };
}
