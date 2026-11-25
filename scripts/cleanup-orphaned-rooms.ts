/**
 * Removes orphaned rooms — rooms whose every device was unpaired without the
 * room being destroyed. Their contents are permanently unreachable: no device
 * holds the room key or an auth token, so nobody can ever read or delete them
 * through the app. The bytes just sit in the bucket.
 *
 * Usage:
 *   bun run scripts/cleanup-orphaned-rooms.ts           # dry run, changes nothing
 *   bun run scripts/cleanup-orphaned-rooms.ts --apply   # actually delete
 *
 * Needs DATABASE_URL and the S3_* (or R2_*) vars in .env.local (Bun loads it
 * automatically).
 *
 * WHY THIS ISN'T A SQL MIGRATION: deleting a room cascades to messages, and the
 * BEFORE DELETE trigger `enqueue_blob_deletion` only queues blob refs into
 * pending_blob_deletions. The actual bucket objects are removed by application
 * code. A SQL-side delete would queue rows that
 * nothing drains and leak the bytes in the bucket permanently. So the order here
 * is: remove bucket objects → delete the room row (which also clears its
 * queue rows).
 */
import { getDb } from "../lib/db";
import { deleteBlobs, listRoomBlobs } from "../lib/blob-store";

const apply = process.argv.includes("--apply");
const sql = getDb();

function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 ** 2).toFixed(1)} MB`;
}

async function main() {
  // Rooms with no devices left ------------------------------------------------
  const orphans = await sql<{ id: string; created_at: Date }[]>`
    select r.id, r.created_at from rooms r
    where not exists (select 1 from room_devices d where d.room_id = r.id)
    order by r.created_at`;

  if (orphans.length === 0) {
    console.log("No orphaned rooms. Nothing to do.");
    return;
  }

  console.log(
    `${apply ? "DELETING" : "DRY RUN — would delete"} ${orphans.length} orphaned room(s)\n`,
  );

  let totalBytes = 0;
  let totalMsgs = 0;
  let totalBlobs = 0;

  for (const room of orphans) {
    const roomId = room.id;

    const msgs = await sql<{ blob_ref: string | null; bytes: string }[]>`
      select blob_ref,
             (coalesce(octet_length(ciphertext), 0) + coalesce(blob_size, 0)) as bytes
      from messages
      where room_id = ${roomId}`;

    const size = msgs.reduce((acc, m) => acc + Number(m.bytes), 0);

    // Union of blob refs known to messages and objects actually in the bucket,
    // so we also catch objects no message row references any more.
    const refs = new Set(
      msgs.map((m) => m.blob_ref).filter((r): r is string => !!r),
    );
    for (const ref of await listRoomBlobs(roomId)) refs.add(ref);

    totalBytes += size;
    totalMsgs += msgs.length;
    totalBlobs += refs.size;

    console.log(
      `  ${roomId}  created ${room.created_at.toISOString().slice(0, 10)}  ` +
        `${msgs.length} msg  ${refs.size} blob  ${bytes(size)}`,
    );

    if (!apply) continue;

    // 1. Bucket objects first — once the rows are gone we lose the refs.
    if (refs.size > 0) {
      try {
        await deleteBlobs([...refs]);
      } catch (e) {
        console.error(`    ✗ storage delete failed: ${(e as Error).message} — skipping room`);
        continue;
      }
    }

    // 2. The room row. Cascades to messages, room_devices and the blob queue.
    try {
      await sql`delete from rooms where id = ${roomId}`;
    } catch (e) {
      console.error(`    ✗ room delete failed: ${(e as Error).message}`);
      continue;
    }

    console.log("    ✓ removed");
  }

  console.log(
    `\nTotal: ${orphans.length} rooms, ${totalMsgs} messages, ` +
      `${totalBlobs} blobs, ${bytes(totalBytes)}`,
  );
  if (!apply) {
    console.log("\nNothing was changed. Re-run with --apply to delete.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
