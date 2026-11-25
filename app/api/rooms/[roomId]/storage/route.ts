import { getDb } from "@/lib/db";
import { MAX_ROOM_BYTES, roomStorageUsed } from "@/lib/room-cleanup";
import { requireRoomMember } from "@/lib/auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  req: Request,
  ctx: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await ctx.params;
  if (!UUID_RE.test(roomId)) {
    return Response.json({ error: "Invalid id" }, { status: 400 });
  }
  const auth = await requireRoomMember(req, roomId);
  if (auth instanceof Response) return auth;

  // Single index-driven aggregate via Postgres function instead of
  // pulling every ciphertext row into the route handler just to sum lengths.
  try {
    const bytes = await roomStorageUsed(roomId);
    const [room] = await getDb()<{ auto_cleanup: boolean }[]>`
      select auto_cleanup from rooms where id = ${roomId}`;
    return Response.json({
      bytes,
      max: MAX_ROOM_BYTES,
      autoCleanup: !!room?.auto_cleanup,
    });
  } catch (e) {
    console.error("storage GET failed", e);
    return Response.json(
      { error: "Couldn't load storage" },
      { status: 500 },
    );
  }
}
