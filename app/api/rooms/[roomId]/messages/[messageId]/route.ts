import { getDb } from "@/lib/db";
import { requireRoomMember } from "@/lib/auth";
import { deleteBlobs } from "@/lib/blob-store";
import { publish, roomTopic } from "@/lib/events";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ roomId: string; messageId: string }> },
) {
  const { roomId, messageId } = await ctx.params;
  if (!UUID_RE.test(roomId) || !UUID_RE.test(messageId)) {
    return Response.json({ error: "Invalid id" }, { status: 400 });
  }
  const auth = await requireRoomMember(req, roomId);
  if (auth instanceof Response) return auth;

  const sql = getDb();
  try {
    await sql`delete from messages where room_id = ${roomId} and id = ${messageId}`;
  } catch (e) {
    console.error("delete message failed", e);
    return Response.json(
      { error: "Couldn't delete message" },
      { status: 500 },
    );
  }

  // The delete trigger queued the message's blob (if it was a file). Remove
  // each queued object, then its queue row; a failure leaves the row for the
  // next delete in this room to retry.
  try {
    const pending = await sql<{ id: string; blob_ref: string }[]>`
      select id, blob_ref from pending_blob_deletions where room_id = ${roomId}`;
    for (const p of pending) {
      try {
        await deleteBlobs([p.blob_ref]);
        await sql`delete from pending_blob_deletions where id = ${p.id}`;
      } catch (e) {
        console.warn("blob cleanup failed for", p.blob_ref, e);
      }
    }
  } catch (e) {
    console.warn("blob cleanup failed", e);
  }

  publish(roomTopic(roomId), "message-deleted", { id: messageId });

  return Response.json({ ok: true });
}
