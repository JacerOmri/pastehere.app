import { getDb } from "@/lib/db";
import { requireRoomMember } from "@/lib/auth";
import { publish, roomTopic } from "@/lib/events";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ roomId: string; deviceId: string }> },
) {
  const { roomId, deviceId } = await ctx.params;
  if (!UUID_RE.test(roomId) || !UUID_RE.test(deviceId)) {
    return Response.json({ error: "Invalid id" }, { status: 400 });
  }
  const auth = await requireRoomMember(req, roomId);
  if (auth instanceof Response) return auth;

  try {
    await getDb()`
      delete from room_devices
      where room_id = ${roomId} and device_id = ${deviceId}`;
  } catch (e) {
    console.error("unpair device failed", e);
    return Response.json(
      { error: "Couldn't unpair device" },
      { status: 500 },
    );
  }

  // Hint broadcast — kicked device verifies with the server before evicting
  // its local key (verify before evict).
  publish(roomTopic(roomId), "device-unpaired", { deviceId });

  return Response.json({ ok: true });
}
