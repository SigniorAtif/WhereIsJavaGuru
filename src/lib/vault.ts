// "Remember on this device" for Kaya credentials. The password is encrypted
// with an AES-GCM key that is generated in this browser and stored in
// IndexedDB as non-extractable, so the key itself can't be read out or synced.
// Only the ciphertext sits in localStorage. Nothing here goes to our servers.
const DB = "wijg-vault";
const STORE = "keys";
const KEY_ID = "kaya";
const CIPHER = "wijg:kaya";

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(key: string, value: unknown) {
  const db = await idb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function key(): Promise<CryptoKey> {
  const existing = await idbGet<CryptoKey>(KEY_ID);
  if (existing) return existing;
  const k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await idbPut(KEY_ID, k);
  return k;
}

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function rememberKaya(username: string, password: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify({ username, password }));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), data);
  localStorage.setItem(CIPHER, JSON.stringify({ iv: b64(iv), ct: b64(ct) }));
}

export async function recallKaya(): Promise<{ username: string; password: string } | null> {
  const raw = localStorage.getItem(CIPHER);
  if (!raw) return null;
  try {
    const { iv, ct } = JSON.parse(raw) as { iv: string; ct: string };
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await key(), unb64(ct));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch {
    localStorage.removeItem(CIPHER);
    return null;
  }
}

export const hasRememberedKaya = () => typeof localStorage !== "undefined" && !!localStorage.getItem(CIPHER);
export const forgetKaya = () => localStorage.removeItem(CIPHER);
