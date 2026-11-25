/**
 * End-to-end check of file handling against a RUNNING server and a real
 * S3-compatible store: presigned upload and download, size and signature
 * enforcement, bucket CORS, and object removal on delete, clear, auto-cleanup
 * and destroy.
 *
 * Creates and destroys one room; use a throwaway database and bucket. Set the
 * bucket's CORS first (scripts/bucket-cors.ts http://localhost:3000).
 *
 *   BASE=http://127.0.0.1:3000 DATABASE_URL=postgresql://… node scripts/e2e/files.mjs
 */
import { randomBytes, randomUUID } from "node:crypto";
import postgres from "postgres";
const U = process.env.BASE ?? "http://127.0.0.1:3000";
const sql = postgres(process.env.DATABASE_URL);
const b64 = (n) => randomBytes(n).toString("base64");
let pass = 0, fail = 0; let ipn = 0;
const ok = (c, name, extra = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${c ? "" : "  " + extra}`); };
const roomId = randomUUID(), deviceId = randomUUID(), token = b64(32);
const req = (method, path, body) => fetch(U + path, { method, headers: { "x-device-id": deviceId, "x-room-token": token, "x-real-ip": `10.2.0.${ipn++ % 250}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
let r = await fetch(U + "/api/rooms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ roomId, device: { deviceId, deviceType: "computer", publicKey: b64(32), ephemeralPubkey: b64(32), wrapIv: b64(12), wrappedRoomKey: b64(48), authToken: token } }) });
ok(r.status === 200, "create room");

async function upload(bytes) {
  const r = await req("POST", `/api/rooms/${roomId}/blobs`, { size: bytes.length }); const j = await r.json();
  const put = await fetch(j.upload_url, { method: "PUT", body: bytes, headers: { "content-type": "application/octet-stream" } });
  return { ...j, putStatus: put.status, putBody: put.ok ? "" : (await put.text()).slice(0, 200) };
}
async function addFile(bytes) {
  const up = await upload(bytes);
  const r = await req("POST", `/api/rooms/${roomId}/messages`, { kind: "file", iv: b64(12), blob_ref: up.blob_ref, blob_size: bytes.length, filename_iv: b64(12), filename_ct: b64(24) });
  return { up, msg: await r.json(), status: r.status };
}
const exists = async (ref) => { const r = await req("GET", `/api/rooms/${roomId}/blobs/${ref.split("/")[1]}`); if (r.status !== 200) return `route ${r.status}`; const d = await fetch((await r.json()).url); return d.status; };

const data = randomBytes(256 * 1024);
const f1 = await addFile(data);
ok(f1.up.putStatus === 200, "presigned PUT accepted by the S3 server", `${f1.up.putStatus} ${f1.up.putBody}`);
ok(f1.status === 200, "file message stored");
r = await req("GET", `/api/rooms/${roomId}/blobs/${f1.up.blob_ref.split("/")[1]}`); let j = await r.json();
const dl = await fetch(j.url); const got = Buffer.from(await dl.arrayBuffer());
ok(dl.status === 200 && got.equals(data), "presigned GET returns the exact bytes", `${dl.status} len ${got.length}`);

// size is bound into the signature
r = await req("POST", `/api/rooms/${roomId}/blobs`, { size: 1000 }); j = await r.json();
let put = await fetch(j.upload_url, { method: "PUT", body: randomBytes(5000) });
ok(put.status >= 400, "upload of a different size than signed is rejected", String(put.status));
put = await fetch(j.upload_url.replace(/X-Amz-Signature=[0-9a-f]{8}/, "X-Amz-Signature=00000000"), { method: "PUT", body: randomBytes(1000) });
ok(put.status === 403, "tampered signature rejected", String(put.status));

// browser preflight (CORS) as set by scripts/bucket-cors.ts
const pre = await fetch(f1.up.upload_url, { method: "OPTIONS", headers: { origin: "http://localhost:3000", "access-control-request-method": "PUT", "access-control-request-headers": "content-type" } });
ok(pre.status < 300 && pre.headers.get("access-control-allow-origin") === "http://localhost:3000", "CORS preflight allows the site origin", `${pre.status} ${pre.headers.get("access-control-allow-origin")}`);
const preBad = await fetch(f1.up.upload_url, { method: "OPTIONS", headers: { origin: "https://evil.example", "access-control-request-method": "PUT" } });
ok(preBad.status >= 400 || preBad.headers.get("access-control-allow-origin") === null, "CORS preflight refuses another origin", `${preBad.status} ${preBad.headers.get("access-control-allow-origin")}`);

// delete single message → object removed, queue drained
r = await req("DELETE", `/api/rooms/${roomId}/messages/${f1.msg.id}`);
ok(r.status === 200, "delete file message");
ok((await sql`select count(*)::int n from pending_blob_deletions where room_id=${roomId}`)[0].n === 0, "blob queue drained after delete");
ok((await exists(f1.up.blob_ref)) === "route 404", "blob no longer served for the room");

// object really gone from the store: sign a fresh download through a new message pointing at the same ref
const probe = await req("POST", `/api/rooms/${roomId}/messages`, { kind: "file", iv: b64(12), blob_ref: f1.up.blob_ref, blob_size: 10, filename_iv: b64(12), filename_ct: b64(24) });
ok((await exists(f1.up.blob_ref)) === 404, "object is gone from the S3 server", String(await exists(f1.up.blob_ref)));
await req("DELETE", `/api/rooms/${roomId}/messages/${(await probe.json()).id}`);

// clear → all objects removed
const a = await addFile(randomBytes(4096)), b = await addFile(randomBytes(8192));
await req("DELETE", `/api/rooms/${roomId}/messages`);
const pa = await req("POST", `/api/rooms/${roomId}/messages`, { kind: "file", iv: b64(12), blob_ref: a.up.blob_ref, blob_size: 10, filename_iv: b64(12), filename_ct: b64(24) });
const pb = await req("POST", `/api/rooms/${roomId}/messages`, { kind: "file", iv: b64(12), blob_ref: b.up.blob_ref, blob_size: 10, filename_iv: b64(12), filename_ct: b64(24) });
ok((await exists(a.up.blob_ref)) === 404 && (await exists(b.up.blob_ref)) === 404, "clear removed every object");
await req("DELETE", `/api/rooms/${roomId}/messages`);

// auto-cleanup eviction removes the evicted object
await req("PATCH", `/api/rooms/${roomId}`, { autoCleanup: true });
const first = await addFile(randomBytes(2048));
const big = 16 * 1024 * 1024;
for (let i = 0; i < 6; i++) await req("POST", `/api/rooms/${roomId}/messages`, { kind: "file", iv: b64(12), blob_ref: `${roomId}/${randomUUID()}.bin`, blob_size: big, filename_iv: b64(12), filename_ct: b64(24) });
r = await req("GET", `/api/rooms/${roomId}/messages`); j = await r.json();
ok(!j.messages.some((m) => m.id === first.msg.id), "auto-cleanup evicted the oldest file message");
const pf = await req("POST", `/api/rooms/${roomId}/messages`, { kind: "file", iv: b64(12), blob_ref: first.up.blob_ref, blob_size: 10, filename_iv: b64(12), filename_ct: b64(24) });
ok((await exists(first.up.blob_ref)) === 404, "evicted object removed from the S3 server", String(await exists(first.up.blob_ref)));

// destroy → objects removed
await req("DELETE", `/api/rooms/${roomId}/messages`);
await req("PATCH", `/api/rooms/${roomId}`, { autoCleanup: false });
const last = await addFile(randomBytes(1024));
r = await req("GET", `/api/rooms/${roomId}/blobs/${last.up.blob_ref.split("/")[1]}`); const lastUrl = (await r.json()).url;
ok((await fetch(lastUrl)).status === 200, "object present before destroy");
r = await req("DELETE", `/api/rooms/${roomId}`);
ok(r.status === 200 && (await fetch(lastUrl)).status === 404, "destroy removed the room's objects");

console.log(`\n${pass} passed, ${fail} failed`); await sql.end(); process.exit(fail ? 1 : 0);
