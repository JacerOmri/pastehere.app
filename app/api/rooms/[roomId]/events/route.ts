import { requireRoomMember } from "@/lib/auth";
import { eventStream, roomTopic } from "@/lib/events";

export const dynamic = "force-dynamic";

/**
 * Live room events (new/deleted messages, devices joining or leaving, room
 * destroyed) as a Server-Sent Events stream. Members only: the same
 * device-token check as every other room route.
 */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await ctx.params;
  const auth = await requireRoomMember(req, roomId);
  if (auth instanceof Response) return auth;

  return eventStream(req, roomTopic(roomId), {
    // A device already has its own message from the POST response; echoing it
    // back would race that response and show the item as someone else's.
    skip: (event, payload) =>
      event === "message" &&
      (payload as { sender_device_id?: string } | null)?.sender_device_id ===
        auth.deviceId,
    // The token was only checked at connect time, so end the stream once this
    // device stops being a member: when it is unpaired, or the room is gone.
    closeAfter: (event, payload) =>
      event === "room-destroyed" ||
      (event === "device-unpaired" &&
        (payload as { deviceId?: string } | null)?.deviceId === auth.deviceId),
  });
}
