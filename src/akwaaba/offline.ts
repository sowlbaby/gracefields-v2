import { AkRecord, AkSession, Known, localPhone, normName, phoneComplete, similarName } from './core';

/**
 * Akwaaba offline (Part 5). Before the service the phone keeps a small pack: the open services, the form
 * choices and coded phone matches with first names only, never the member list. Records saved without a
 * signal wait encrypted on the phone and go oldest first; the server keeps one person and one visit.
 */

/* ---------------- Coded phone matches ---------------- */

/**
 * A one way code for a phone number, so the pack can recognise a number without holding it.
 * SERVER: a salted HMAC issued with the pack; this sample uses a fixed salt and two FNV-1a passes.
 */
export function phoneCode(raw: string, salt = 'gfc-ahodwo'): string {
  const s = `${salt}:${localPhone(raw)}`;
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x9e3779b9;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x01000193 ^ i) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

export interface PackEntry {
  code: string;
  /** First name and last initial only. */
  name: string;
  first: string;
  kind: Known['kind'];
  visits: number;
  hereToday: boolean;
  visitDays?: string[];
  branch?: string;
  hasArea: boolean;
}

export interface Pack {
  day: string;
  at: string;
  branch: string;
  sessions: AkSession[];
  areas: string[];
  sources: string[];
  matches: PackEntry[];
}

const short = (name: string) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.pop();
  return last ? `${first} ${last[0]}.` : first;
};

/** What the phone downloads before the service. No phone numbers and no full names. */
export function buildPack(known: Known[], o: { day: string; at: string; branch: string; sessions: AkSession[]; areas: string[]; sources: string[] }): Pack {
  return {
    ...o,
    matches: known.filter((k) => phoneComplete(k.phone)).map((k) => ({
      code: phoneCode(k.phone), name: short(k.name), first: k.first, kind: k.kind, visits: k.visits, hereToday: k.hereToday, visitDays: k.visitDays, branch: k.branch, hasArea: !!k.area,
    })),
  };
}

/** The pack as people the number screen can match. The typed number fills in the phone on a match. */
export function packKnown(pack: Pack | null): Known[] {
  return (pack?.matches ?? []).map((m) => ({
    id: `pack:${m.code}:${normName(m.name)}`, first: m.first, name: m.name, phone: '', code: m.code, kind: m.kind, visits: m.visits, hereToday: m.hereToday,
    visitDays: m.visitDays, branch: m.branch, fromPack: { hasArea: m.hasArea },
  }));
}

/** Without a pack for today a number cannot be checked here: the record is saved as "To check". */
export const canCheckOffline = (pack: Pack | null, day: string) => !!pack && pack.day === day;

/* ---------------- After sending ---------------- */

/** Once a record is sent, the phone keeps only what today's list needs. The details live on the server. */
export function minimise(r: AkRecord): AkRecord {
  if (r.status === 'waiting') return r;
  // The guardian's number is not kept, only that there is one, so follow up still shows "through the parent".
  return { ...r, code: r.code ?? (r.phone ? phoneCode(r.phone) : undefined), last: r.last ? `${r.last[0]}.` : '', phone: '', whatsapp: '', guardianName: undefined, guardianPhone: r.guardianPhone ? 'on file' : undefined, invitedBy: r.viaInviter ? r.invitedBy : '', title: undefined, consentText: undefined };
}

/* ---------------- The server's side of sending (simulated) ---------------- */

export interface Ledger {
  /** Record keys already saved: sending again never makes a second record. */
  keys: string[];
  /** One person per key: phone code and name, with the day of their last visit. */
  people: { id: string; code: string; name: string; days: string[] }[];
  /** For the lead: the same person registered on two phones. */
  notes: { day: string; name: string; keys: string[] }[];
}

export const emptyLedger = (): Ledger => ({ keys: [], people: [], notes: [] });

/**
 * SERVER: receive records from any phone, oldest first. A key seen before is ignored. The same person
 * (same number and a similar name, or the same name with no number) on the same day keeps one person
 * and one visit, and the lead is told. Nothing is merged across different people.
 */
export function receive(ledger: Ledger, batch: AkRecord[]): { ledger: Ledger; saved: AkRecord[]; repeats: AkRecord[]; ignored: AkRecord[] } {
  const next: Ledger = { keys: [...ledger.keys], people: ledger.people.map((p) => ({ ...p, days: [...p.days] })), notes: [...ledger.notes] };
  const saved: AkRecord[] = [];
  const repeats: AkRecord[] = [];
  const ignored: AkRecord[] = [];
  for (const r of [...batch].sort((a, b) => a.at.localeCompare(b.at))) {
    if (next.keys.includes(r.key)) {
      ignored.push(r);
      continue;
    }
    next.keys.push(r.key);
    const day = r.at.slice(0, 10);
    const name = `${r.first} ${r.last}`.trim();
    const code = r.phone ? phoneCode(r.phone) : '';
    const same = next.people.find((p) => similarName(p.name, name) && (code ? p.code === code : !p.code));
    if (same && same.days.includes(day)) {
      repeats.push(r);
      const note = next.notes.find((n) => n.day === day && n.name === same.name);
      if (note) note.keys.push(r.key);
      else next.notes.push({ day, name: same.name, keys: [r.key] });
      continue;
    }
    if (same) same.days.push(day);
    else next.people.push({ id: r.key, code, name, days: [day] });
    saved.push(r);
  }
  return { ledger: next, saved, repeats, ignored };
}

/* ---------------- Encrypted queue ---------------- */

const DB = 'gf-akwaaba';
const STORE = 'keys';

/** A non-extractable AES-GCM key kept in IndexedDB: the waiting records cannot be read off the phone's storage. */
async function deviceKey(): Promise<CryptoKey> {
  const subtle = globalThis.crypto.subtle;
  if (typeof indexedDB === 'undefined') return memoryKey ??= await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const db = await new Promise<IDBDatabase>((ok, fail) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
  const get = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
  const found = await get(db.transaction(STORE).objectStore(STORE).get('queue')) as CryptoKey | undefined;
  if (found) return found;
  const key = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await get(db.transaction(STORE, 'readwrite').objectStore(STORE).put(key, 'queue'));
  return key;
}
let memoryKey: CryptoKey | undefined;

const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function seal(value: unknown, key?: CryptoKey): Promise<string> {
  const k = key ?? (await deviceKey());
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(value));
  const ct = new Uint8Array(await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, data));
  return `${toB64(iv)}.${toB64(ct)}`;
}

export async function open<T>(sealed: string, key?: CryptoKey): Promise<T> {
  const k = key ?? (await deviceKey());
  const [iv, ct] = sealed.split('.').map(fromB64);
  const plain = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, ct);
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
