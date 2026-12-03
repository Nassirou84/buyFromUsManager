// Device binding: this browser's own ECDSA P-256 key.
//
// The private key is generated once with WebCrypto as NON-extractable and kept in
// IndexedDB, so scripts can ask the browser to sign with it but can never read it out:
// copying the site's cookies or local storage to another machine does not copy the key.
// The API identifies the device by keyId = base64url(SHA-256(SPKI public key)).
//
// Every API request (except file uploads) is signed by the axios interceptor in
// utils/axios.ts. Signed string, joined by "\n" (must match the API's
// DeviceSignatureVerifier):
//   BFU-DEVICE-V1, METHOD, URL path, unix timestamp (s), nonce, base64url(SHA-256(body))

const DB_NAME = 'bfu-device';
const STORE = 'keys';
const RECORD = 'primary';
const VERSION = 'BFU-DEVICE-V1';

type StoredKey = {
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  spki: string; // base64
  keyId: string; // base64url
};

let keyPromise: Promise<StoredKey | null> | null = null;

const encoder = new TextEncoder();

const toBase64 = (bytes: ArrayBuffer | Uint8Array): string => {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  view.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
};

const toBase64Url = (bytes: ArrayBuffer | Uint8Array): string =>
  toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const isDeviceKeySupported = (): boolean =>
  typeof window !== 'undefined' &&
  typeof indexedDB !== 'undefined' &&
  !!window.crypto?.subtle &&
  window.isSecureContext;

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const readKey = async (db: IDBDatabase): Promise<StoredKey | undefined> =>
  new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(RECORD);
    request.onsuccess = () => resolve(request.result as StoredKey | undefined);
    request.onerror = () => reject(request.error);
  });

const writeKey = async (db: IDBDatabase, value: StoredKey): Promise<void> =>
  new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, RECORD);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

const createKey = async (): Promise<StoredKey> => {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    false, // the private key can never be exported
    ['sign', 'verify'],
  );
  const spki = await crypto.subtle.exportKey('spki', pair.publicKey);
  const digest = await crypto.subtle.digest('SHA-256', spki);
  return {
    privateKey: pair.privateKey,
    publicKey: pair.publicKey,
    spki: toBase64(spki),
    keyId: toBase64Url(digest),
  };
};

/**
 * This browser's device key, created on first use. Null when the browser cannot hold one
 * (no WebCrypto/IndexedDB, plain-http page, private mode refusing IndexedDB...).
 */
export const getDeviceKey = (): Promise<StoredKey | null> => {
  if (!isDeviceKeySupported()) return Promise.resolve(null);

  if (!keyPromise) {
    keyPromise = (async () => {
      try {
        const db = await openDb();
        const existing = await readKey(db);
        if (existing?.privateKey && existing.keyId) return existing;
        const created = await createKey();
        await writeKey(db, created);
        return created;
      } catch {
        // Retry on the next request instead of caching the failure forever.
        keyPromise = null;
        return null;
      }
    })();
  }

  return keyPromise;
};

export const getDeviceKeyId = async (): Promise<string | null> => (await getDeviceKey())?.keyId ?? null;

const deviceName = (): string => {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Navigateur';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /iPhone|iPad/.test(ua)
      ? 'iOS'
      : /Android/.test(ua)
        ? 'Android'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return os ? `${browser} · ${os}` : browser;
};

/**
 * Headers proving this request comes from this device. Returns null when the browser has no
 * device key (the API then treats the request as unsigned).
 */
export const signRequest = async (
  method: string,
  path: string,
  body: string,
): Promise<Record<string, string> | null> => {
  const key = await getDeviceKey();
  if (!key) return null;

  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
  const bodyHash = toBase64Url(await crypto.subtle.digest('SHA-256', encoder.encode(body)));
  const canonical = [VERSION, method.toUpperCase(), path, timestamp, nonce, bodyHash].join('\n');
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key.privateKey,
    encoder.encode(canonical),
  );

  return {
    'X-Device-Key-Id': key.keyId,
    'X-Device-Public-Key': key.spki,
    'X-Device-Timestamp': timestamp,
    'X-Device-Nonce': nonce,
    'X-Device-Signature': toBase64Url(signature),
    'X-Device-Type': 'web',
    'X-Device-Name': encodeURIComponent(deviceName()),
  };
};
