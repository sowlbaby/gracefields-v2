import { useSyncExternalStore } from 'react';
import { scopeName } from '../settings/branches';
import { MEMBER_ACCOUNTS, MemberAccount, accountOf } from './accounts';

/**
 * The member's own record and requests made from the app: profile changes, family, privacy, attendance
 * corrections, phone change and sign in history.
 * SERVER: these are the People, Attendance and account services. The prototype keeps them in memory only,
 * never in browser storage (family and personal details are not stored on the phone).
 */

export type ReqStatus = 'Sent' | 'Approved' | 'Not approved';

export interface Profile {
  photo?: string;
  whatsapp: string;
  email: string;
  occupation: string;
  emergencyName: string;
  emergencyPhone: string;
  fullName: string;
  dob: string;
  marital: string;
  baptised: string;
  branch: string;
}

/** Needs approval: the old value stays until the Church Secretary approves. */
export const APPROVAL_FIELDS = [
  { id: 'fullName', label: 'Name' },
  { id: 'dob', label: 'Date of birth' },
  { id: 'marital', label: 'Marital status' },
  { id: 'baptised', label: 'Baptism' },
  { id: 'branch', label: 'Branch' },
] as const;
export type ApprovalField = (typeof APPROVAL_FIELDS)[number]['id'];

export interface ChangeRequest {
  id: string;
  userId: string;
  field: ApprovalField;
  from: string;
  to: string;
  status: ReqStatus;
  reason?: string;
  at: string;
}

export interface FamilyRequest {
  id: string;
  userId: string;
  kind: 'add' | 'remove';
  person: string;
  relation: string;
  /** The other adult in the household must agree first. */
  needsAgreeFrom?: string;
  status: 'Waiting for agreement' | 'Sent' | 'Approved' | 'Not approved';
  reason?: string;
  at: string;
}

export interface OfficeRequest {
  id: string;
  userId: string;
  /** 'giving' is "Ask about a record" from Giving: it goes to the Treasurer, never the Church Secretary. */
  kind: 'data-copy' | 'close-account' | 'correction' | 'giving';
  note: string;
  status: ReqStatus;
  at: string;
}

export interface Device {
  id: string;
  name: string;
  lastSeen: string;
}

interface State {
  profiles: Record<string, Profile>;
  changes: ChangeRequest[];
  family: FamilyRequest[];
  office: OfficeRequest[];
  /** Consent given or changed, newest first. */
  consents: Record<string, { at: string; text: string }[]>;
  /** Giving and statements stay closed for 24 hours after a phone number change. */
  phoneChangedAt: Record<string, string>;
  /** Other phones signed in to this account (this phone is added on screen). */
  devices: Record<string, Device[]>;
  signIns: Record<string, { at: string; device: string; place: string }[]>;
}

const KOFI: Partial<Profile> = { whatsapp: '0552194012', email: 'kofi.agyemang@mail.gh', occupation: 'KNUST Student', emergencyName: 'Samuel Agyemang', emergencyPhone: '0243019981', marital: 'Single', baptised: 'Baptised 2024' };

const seedProfile = (a: MemberAccount): Profile => ({
  whatsapp: '',
  email: '',
  occupation: '',
  emergencyName: '',
  emergencyPhone: '',
  marital: a.kind === 'teen' ? 'Single' : 'Married',
  baptised: a.kind === 'visitor' ? 'Not yet' : 'Baptised',
  ...(a.userId === 'u-agyemang' ? KOFI : {}),
  fullName: a.fullName,
  dob: a.dob,
  branch: scopeName(a.branchId),
});

const initial = (): State => ({
  profiles: Object.fromEntries(MEMBER_ACCOUNTS.map((a) => [a.userId, seedProfile(a)])),
  changes: [],
  family: [],
  office: [],
  consents: {
    'u-agyemang': [
      { at: '2026-11-02T10:15:00', text: 'Agreed to the privacy notice' },
      { at: '2026-11-02T10:16:00', text: 'Said yes to SMS and WhatsApp messages' },
    ],
  },
  phoneChangedAt: {},
  devices: {
    'u-agyemang': [{ id: 'dev-sample-tecno', name: 'Tecno Spark 10 (Android)', lastSeen: '2026-12-20T09:12:00' }],
    'u-m-yaw': [{ id: 'dev-sample-a14', name: 'Samsung A14 (Android)', lastSeen: '2026-12-22T19:40:00' }],
  },
  signIns: {
    'u-agyemang': [
      { at: '2026-12-20T08:55:00', device: 'Tecno Spark 10 (Android)', place: 'Kumasi' },
      { at: '2026-12-13T08:41:00', device: 'Tecno Spark 10 (Android)', place: 'Kumasi' },
    ],
  },
});

let state: State = initial();
const subs = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  subs.forEach((f) => f());
};
const id = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const now = () => new Date().toISOString();

export const getRecords = () => state;
export const subscribeRecords = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const useRecords = () => useSyncExternalStore(subscribeRecords, getRecords, getRecords);
export const profileOf = (userId: string): Profile => state.profiles[userId] ?? seedProfile(accountOf(userId) ?? MEMBER_ACCOUNTS[0]);
/** For tests. */
export const resetRecords = () => set(initial());

/* Profile */

export type DirectPatch = Partial<Pick<Profile, 'photo' | 'whatsapp' | 'email' | 'occupation' | 'emergencyName' | 'emergencyPhone'>>;

export function checkDirect(p: DirectPatch): string | null {
  if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return 'Check the email address.';
  for (const n of [p.whatsapp, p.emergencyPhone]) if (n && !/^0\d{9}$/.test(n.replace(/\s/g, ''))) return 'Phone numbers have 10 digits and start with 0.';
  if (p.emergencyPhone && !p.emergencyName?.trim()) return 'Add the emergency contact’s name.';
  return null;
}

export function saveDirect(userId: string, p: DirectPatch): string | null {
  const why = checkDirect(p);
  if (why) return why;
  const phone = (k: string) => k === 'whatsapp' || k === 'emergencyPhone';
  const clean = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v !== 'string' || k === 'photo' ? v : phone(k) ? v.replace(/\s/g, '') : v.trim()]));
  set({ profiles: { ...state.profiles, [userId]: { ...profileOf(userId), ...clean } } });
  return null;
}

/** A short list of what is missing, not a score. */
export function finishList(p: Profile): { id: string; label: string }[] {
  return [
    !p.email && { id: 'email', label: 'Add your email' },
    !p.emergencyName && { id: 'emergency', label: 'Add an emergency contact' },
    !p.occupation && { id: 'occupation', label: 'Add your occupation' },
    !p.photo && { id: 'photo', label: 'Add a photo' },
  ].filter((x): x is { id: string; label: string } => !!x);
}

export function askChange(userId: string, field: ApprovalField, to: string): string | null {
  const v = to.trim();
  const from = profileOf(userId)[field];
  if (!v) return 'Enter the new value.';
  if (v === from) return 'That is the same as now.';
  if (field === 'dob' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Choose a date.';
  if (state.changes.some((c) => c.userId === userId && c.field === field && c.status === 'Sent')) return 'You already asked to change this. Wait for the answer.';
  set({ changes: [{ id: id('chg'), userId, field, from, to: v, status: 'Sent', at: now() }, ...state.changes] });
  return null;
}

/** Church Secretary decides. Approving changes the record; not approving needs a reason the member sees. */
export function decideChange(reqId: string, approve: boolean, reason?: string): string | null {
  const r = state.changes.find((c) => c.id === reqId);
  if (!r || r.status !== 'Sent') return 'This request was already decided.';
  if (!approve && !reason?.trim()) return 'Give a reason the member will see.';
  const changes = state.changes.map((c) => (c.id === reqId ? { ...c, status: approve ? ('Approved' as const) : ('Not approved' as const), reason: approve ? undefined : reason!.trim() } : c));
  const profiles = approve ? { ...state.profiles, [r.userId]: { ...profileOf(r.userId), [r.field]: r.to } } : state.profiles;
  set({ changes, profiles });
  return null;
}

/* Family */

export function askFamily(userId: string, kind: 'add' | 'remove', person: string, relation: string, otherAdult?: string): string | null {
  if (!person.trim()) return kind === 'add' ? 'Enter the person’s full name.' : 'Choose who to remove.';
  if (kind === 'add' && !relation) return 'Choose how they are related to you.';
  if (state.family.some((f) => f.userId === userId && f.person === person.trim() && (f.status === 'Sent' || f.status === 'Waiting for agreement'))) return 'You already asked about this person.';
  set({ family: [{ id: id('fam'), userId, kind, person: person.trim(), relation, needsAgreeFrom: otherAdult, status: otherAdult ? 'Waiting for agreement' : 'Sent', at: now() }, ...state.family] });
  return null;
}

/** The other adult agrees or says no. Agreement sends it to the church office. */
export function answerFamily(reqId: string, byUserId: string, agree: boolean) {
  set({ family: state.family.map((f) => (f.id === reqId && f.needsAgreeFrom === byUserId ? { ...f, status: agree ? 'Sent' : 'Not approved', reason: agree ? undefined : 'The other adult in your household did not agree.' } : f)) });
}

export function decideFamily(reqId: string, approve: boolean, reason?: string) {
  set({ family: state.family.map((f) => (f.id === reqId && f.status === 'Sent' ? { ...f, status: approve ? 'Approved' : 'Not approved', reason: approve ? undefined : reason?.trim() || 'Please speak to the church office.' } : f)) });
}

/* Privacy and corrections */

export function askOffice(userId: string, kind: OfficeRequest['kind'], note: string): string | null {
  if ((kind === 'correction' || kind === 'giving') && note.trim().length < 3) return 'Tell us what looks wrong.';
  if (kind !== 'correction' && kind !== 'giving' && state.office.some((o) => o.userId === userId && o.kind === kind && o.status === 'Sent')) return 'You already asked. The church office will reply.';
  set({ office: [{ id: id('off'), userId, kind, note: note.trim().slice(0, 300), status: 'Sent', at: now() }, ...state.office] });
  return null;
}

export function decideOffice(reqId: string, approve: boolean) {
  set({ office: state.office.map((o) => (o.id === reqId ? { ...o, status: approve ? 'Approved' : 'Not approved' } : o)) });
}

export function addConsent(userId: string, text: string) {
  set({ consents: { ...state.consents, [userId]: [{ at: now(), text }, ...(state.consents[userId] ?? [])] } });
}

/* Security */

export const HOLD_HOURS = 24;

/** After a phone number change, giving and statements wait 24 hours. */
export function moneyOpensAt(userId: string): string | null {
  const at = state.phoneChangedAt[userId];
  if (!at) return null;
  const opens = new Date(new Date(at).getTime() + HOLD_HOURS * 3600_000);
  return opens.getTime() > Date.now() ? opens.toISOString() : null;
}

/** The new number is verified with a code first. The old number gets a message. */
export function changePhone(userId: string, newPhone: string): { oldPhone: string } {
  const a = accountOf(userId)!;
  const oldPhone = a.phone;
  // SERVER: updates the account and People record and texts the old number.
  a.phone = newPhone;
  set({ phoneChangedAt: { ...state.phoneChangedAt, [userId]: now() } });
  return { oldPhone };
}

export const oldNumberText = (newEnding: string) => `Gracefields Chapel: the phone number on your account was changed to one ending ${newEnding}. If this was not you, call the church office.`;

export function devicesOf(userId: string): Device[] {
  return state.devices[userId] ?? [];
}
export function signOutOther(userId: string, deviceId: string) {
  set({ devices: { ...state.devices, [userId]: devicesOf(userId).filter((d) => d.id !== deviceId) } });
}
/** "I lost my phone": every other phone is signed out at once. */
export function signOutEverywhereElse(userId: string): number {
  const n = devicesOf(userId).length;
  set({ devices: { ...state.devices, [userId]: [] } });
  return n;
}
export function recordSignIn(userId: string, device: string) {
  set({ signIns: { ...state.signIns, [userId]: [{ at: now(), device, place: 'Kumasi' }, ...(state.signIns[userId] ?? [])].slice(0, 10) } });
}

/** A readable name for this phone, from the browser. */
export function thisDeviceName(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'This device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : '';
  return browser ? `${browser} on ${os}` : os;
}

if (import.meta.env?.DEV && typeof window !== 'undefined') {
  (window as unknown as { __memberRecords: unknown }).__memberRecords = { getRecords, decideChange, answerFamily, decideFamily };
}
