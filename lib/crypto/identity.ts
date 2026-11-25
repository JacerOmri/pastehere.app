import { x25519 } from "@noble/curves/ed25519.js";
import { idb } from "./idb";
import { randomIV } from "./random";
import { asAB } from "./buf";

interface StoredIdentity {
  deviceId: string;
  publicKey: Uint8Array;
  wrappedPrivKey: Uint8Array;
  wrappedPrivIv: Uint8Array;
  kek: CryptoKey; // non-extractable AES-GCM 256
}

export interface DeviceIdentity {
  deviceId: string;
  publicKey: Uint8Array<ArrayBuffer>;
  /** Decrypts the wrapped X25519 private key on demand. Bytes are transient. */
  getPrivateKey: () => Promise<Uint8Array<ArrayBuffer>>;
}

let cached: StoredIdentity | null = null;
let inflight: Promise<StoredIdentity> | null = null;

/** Allocate a fresh in-memory identity. Nothing is persisted yet. */
async function mintInMemory(): Promise<StoredIdentity> {
  const kek = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    /* extractable */ false,
    ["encrypt", "decrypt"],
  );

  const priv = asAB(x25519.utils.randomSecretKey());
  const pub = asAB(x25519.getPublicKey(priv));
  const iv = randomIV();

  const wrappedBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    kek,
    priv,
  );

  return {
    deviceId: crypto.randomUUID(),
    publicKey: pub,
    wrappedPrivKey: new Uint8Array(wrappedBuf),
    wrappedPrivIv: iv,
    kek,
  };
}

/**
 * Single-flight identity load/create.
 *
 * Without this, two concurrent callers (React StrictMode double-invoke, two
 * effects firing on first render, or two tabs of the app loading at once)
 * could each see `cached === null`, each mint a fresh KEK, and each call
 * `idb.put()` — the second write silently overwrites the first, and every
 * room key wrapped under the loser's KEK becomes permanently undecryptable.
 *
 * Defense is layered:
 *   • `inflight` deduplicates concurrent callers within ONE tab's module
 *     instance — they all await the same promise.
 *   • `idb.add` is atomic per-store, so if two TABS race past their separate
 *     `inflight` checks, only one `add` succeeds (`ConstraintError` on the
 *     other). The loser reloads the winner's row instead of overwriting.
 *
 * Net: exactly one (deviceId, KEK, X25519 keypair) is ever persisted per
 * browser profile, and every caller — across effects, components, and tabs
 * — converges on it.
 */
async function loadOrCreate(): Promise<StoredIdentity> {
  if (cached) return cached;
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const existing = await idb.get<StoredIdentity>("identity", "device");
      if (existing) {
        cached = existing;
        return existing;
      }

      const fresh = await mintInMemory();
      try {
        await idb.add("identity", "device", fresh);
        cached = fresh;
        return fresh;
      } catch {
        // Cross-tab race: another context wrote first. Discard our freshly-
        // minted KEK (nothing was persisted under it) and load the winner.
        const winner = await idb.get<StoredIdentity>("identity", "device");
        if (!winner) {
          // The add failed for a non-ConstraintError reason and no row exists.
          // Surface that — better to fail loudly than mint a second time.
          throw new Error("identity create failed");
        }
        cached = winner;
        return winner;
      }
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

export async function getDeviceIdentity(): Promise<DeviceIdentity> {
  const stored = await loadOrCreate();
  return {
    deviceId: stored.deviceId,
    publicKey: asAB(stored.publicKey),
    getPrivateKey: async () => {
      const pt = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: asAB(stored.wrappedPrivIv) },
        stored.kek,
        asAB(stored.wrappedPrivKey),
      );
      return new Uint8Array(pt);
    },
  };
}

/** Used by roomkey.ts. The KEK is per-device and never leaves IDB. */
export async function getKEK(): Promise<CryptoKey> {
  return (await loadOrCreate()).kek;
}
