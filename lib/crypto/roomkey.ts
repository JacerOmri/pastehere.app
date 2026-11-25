import { idb } from "./idb";
import { getKEK } from "./identity";
import { randomIV, randomBytes } from "./random";
import { asAB } from "./buf";

interface StoredRoomKey {
  wrappedKey: Uint8Array;
  iv: Uint8Array;
}

/** Generate raw bytes for a new AES-256 roomKey. */
export function generateRoomKeyBytes(): Uint8Array<ArrayBuffer> {
  return randomBytes(32);
}

/** Encrypt the roomKey bytes under the device KEK and store in IDB. */
export async function saveRoomKey(
  roomId: string,
  keyBytes: Uint8Array,
): Promise<void> {
  const kek = await getKEK();
  const iv = randomIV();
  const wrappedBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    kek,
    asAB(keyBytes),
  );
  const record: StoredRoomKey = {
    wrappedKey: new Uint8Array(wrappedBuf),
    iv,
  };
  await idb.put("rooms", roomId, record);
}

/** Decrypt + return a non-extractable CryptoKey suitable for encrypt/decrypt. */
export async function loadRoomKey(roomId: string): Promise<CryptoKey | null> {
  const bytes = await loadRoomKeyBytes(roomId);
  if (!bytes) return null;
  return crypto.subtle.importKey(
    "raw",
    bytes,
    { name: "AES-GCM" },
    /* extractable */ false,
    ["encrypt", "decrypt"],
  );
}

/** Raw bytes — for pairing-out only. Caller must not persist. */
export async function loadRoomKeyBytes(
  roomId: string,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const record = await idb.get<StoredRoomKey>("rooms", roomId);
  if (!record) return null;
  const kek = await getKEK();
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: asAB(record.iv) },
    kek,
    asAB(record.wrappedKey),
  );
  return new Uint8Array(pt);
}

export function deleteRoomKey(roomId: string): Promise<unknown> {
  return idb.delete("rooms", roomId);
}

export async function listRoomIds(): Promise<string[]> {
  const keys = await idb.keys("rooms");
  return keys.map(String);
}
