import { getDb } from "@/lib/db";
import { MAX_ROOM_BYTES, roomStorageUsed } from "@/lib/room-cleanup";
import { requireRoomMember } from "@/lib/auth";
import { signBlobUpload } from "@/lib/blob-store";
import { randomUUID } from "crypto";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Ciphertext ceiling = 15 MB plaintext + AES-GCM tag headroom. Enforced here
// and made tamper-proof by the signed upload URL, which only accepts exactly
// the size it was issued for.
const MAX_BLOB_BYTES = 16 * 1024 * 1024; // 16 MB

// Issue a short-lived signed upload URL so the client can PUT the encrypted
// blob straight to the blob store. The bytes never pass through this server.
export async function POST(
  req: Request,
  ctx: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await ctx.params;
  if (!UUID_RE.test(roomId)) {
    return Response.json({ error: "Invalid roomId" }, { status: 400 });
  }

  const auth = await requireRoomMember(req, roomId);
  if (auth instanceof Response) return auth;

  // The client tells us the ciphertext size up front for the quota pre-check.
  // The signed URL below is bound to it, so the upload can't be any larger.
  let body: { size?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const size = typeof body.size === "number" ? body.size : NaN;
  if (!Number.isInteger(size) || size <= 0) {
    return Response.json({ error: "Invalid size" }, { status: 400 });
  }
  if (size > MAX_BLOB_BYTES) {
    return Response.json(
      { error: "File too large", code: "file_too_large" },
      { status: 413 },
    );
  }

  try {
    // --- Check room still exists + read its cleanup policy ---
    const [room] = await getDb()<{ auto_cleanup: boolean }[]>`
      select auto_cleanup from rooms where id = ${roomId}`;

    if (!room) {
      return Response.json(
        { error: "Room no longer exists", code: "room_gone" },
        { status: 410 },
      );
    }

    // --- Room storage quota (racy by nature; per-file cap bounds the blast) ---
    // With auto_cleanup ON, don't block here: the file message POST will evict
    // oldest messages to make room. With it OFF, hard-block at 100%.
    if (!room.auto_cleanup && (await roomStorageUsed(roomId)) + size > MAX_ROOM_BYTES) {
      return Response.json(
        { error: "Room storage quota exceeded", code: "quota_exceeded" },
        { status: 507 },
      );
    }
  } catch (e) {
    console.error("quota check failed", e);
    return Response.json(
      { error: "Couldn't check storage quota" },
      { status: 500 },
    );
  }

  // --- Mint a signed upload URL for a fresh, room-scoped path ---
  const blobId = randomUUID();
  const blobRef = `${roomId}/${blobId}.bin`;

  let uploadUrl: string;
  try {
    uploadUrl = await signBlobUpload(blobRef, size);
  } catch (e) {
    console.error("signBlobUpload failed", e);
    return Response.json({ error: "Couldn't start upload" }, { status: 500 });
  }

  return Response.json({ blob_ref: blobRef, upload_url: uploadUrl });
}
