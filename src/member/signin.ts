import { MEMBER_ACCOUNTS, MemberAccount } from './accounts';

/**
 * Member sign in: phone number > 6 digit code > who is signing in (shared phones) > first time check > PIN.
 * SERVER: all of this runs on the server. Codes go by SMS; nothing here is ever logged; the session is an
 * HttpOnly cookie. In this prototype the state lives in memory only, never in browser storage.
 */

export const CODE_MINUTES = 5;
export const CODE_ATTEMPTS = 5;
export const RESEND_SECONDS = 60;
export const CODES_PER_DAY = 5;
export const CHECK_ATTEMPTS = 3;
export const PIN_ATTEMPTS = 5;
export const AWAY_MINUTES = 5;
export const TRUSTED_DAYS = 30;
/** Shown for every number, known or not, so nobody can test whether a number belongs to a member. */
export const CODE_SENT = 'If this number can use the app, we have sent a code to it.';
export const SAMPLE_CODE = '123456';

export interface IssuedCode {
  phone: string;
  device: string;
  code: string;
  at: string;
  attempts: number;
  used: boolean;
}

export interface SignInState {
  codes: IssuedCode[];
  /** First time check: passed, or failures so far. */
  checked: Record<string, true>;
  checkFails: Record<string, number>;
  /** Requests to the Church Secretary after 3 failed checks. Name and date only. */
  officeRequests: { userId: string; at: string }[];
  pins: Record<string, string>;
  pinFails: Record<string, number>;
  devices: Record<string, { id: string; name: string; lastSeen: string }[]>;
}

export const emptySignIn = (): SignInState => ({ codes: [], checked: {}, checkFails: {}, officeRequests: [], pins: {}, pinFails: {}, devices: {} });

type Out<T> = { ok: true; state: SignInState; value: T } | { ok: false; state: SignInState; why: string };

/** Ghana numbers: 024 000 0000, 0240000000, +233 24 000 0000 or 233240000000. Returns 0XXXXXXXXX. */
export function normalisePhone(raw: string): string | null {
  const d = raw.replace(/[^\d+]/g, '').replace(/^\+/, '');
  const local = d.startsWith('233') ? '0' + d.slice(3) : d;
  return /^0[235]\d{8}$/.test(local) ? local : null;
}
export const showPhone = (p: string) => `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}`;

/** The SMS. Its last line lets the phone fill the code in by itself. */
export const smsText = (code: string, domain = 'gracefields.app') => `Your Gracefields code is ${code}. Do not share it.\n\n@${domain} #${code}`;

const mins = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 60000;
const sameDay = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10);

/** Every number gets the same answer and the same limits, whether it belongs to anyone or not. */
export function requestCode(s: SignInState, raw: string, device: string, now: string): Out<{ message: string; phone: string }> {
  const phone = normalisePhone(raw);
  if (!phone) return { ok: false, state: s, why: 'Enter a Ghana mobile number, for example 024 000 0000.' };
  const last = [...s.codes].reverse().find((c) => c.phone === phone && c.device === device);
  if (last && mins(last.at, now) * 60 < RESEND_SECONDS) return { ok: false, state: s, why: `Wait ${Math.ceil(RESEND_SECONDS - mins(last.at, now) * 60)} seconds before asking again.` };
  const today = s.codes.filter((c) => sameDay(c.at, now));
  if (today.filter((c) => c.phone === phone).length >= CODES_PER_DAY || today.filter((c) => c.device === device).length >= CODES_PER_DAY) return { ok: false, state: s, why: 'Too many codes today. Try again tomorrow, or ask at the church office.' };
  // SERVER: a random code, sent by SMS only when the number belongs to someone. The sample always uses 123456.
  const code: IssuedCode = { phone, device, code: SAMPLE_CODE, at: now, attempts: 0, used: false };
  return { ok: true, state: { ...s, codes: [...s.codes, code] }, value: { message: CODE_SENT, phone } };
}

export type Verified = { kind: 'none' } | { kind: 'one'; account: MemberAccount } | { kind: 'many'; firstNames: { userId: string; firstName: string }[] } | { kind: 'not-allowed'; why: string };

/** Who may sign in with this number. Children under 13 never; 13 to 17 only with consent. */
const signersOn = (phone: string) => MEMBER_ACCOUNTS.filter((a) => a.phone === phone);

export function verifyCode(s: SignInState, raw: string, device: string, entered: string, now: string): Out<Verified> {
  const phone = normalisePhone(raw) ?? '';
  const code = [...s.codes].reverse().find((c) => c.phone === phone && c.device === device);
  const bad = (why: string, st = s): Out<Verified> => ({ ok: false, state: st, why });
  if (!code || code.used) return bad('Ask for a new code.');
  if (mins(code.at, now) > CODE_MINUTES) return bad('That code has expired. Ask for a new one.');
  if (code.attempts >= CODE_ATTEMPTS) return bad('Too many tries. Ask for a new code.');
  const typed = entered.replace(/\D/g, '');
  const swap = (c: IssuedCode) => ({ ...s, codes: s.codes.map((x) => (x === code ? c : x)) });
  if (typed !== code.code) {
    const left = CODE_ATTEMPTS - code.attempts - 1;
    return bad(left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many tries. Ask for a new code.', swap({ ...code, attempts: code.attempts + 1 }));
  }
  const state = swap({ ...code, used: true });
  // Only now, after the code, do we say anything about who uses this number.
  const people = signersOn(phone);
  const allowed = people.filter((a) => a.kind !== 'teen' || a.guardianConsent);
  if (!people.length) return { ok: true, state, value: { kind: 'none' } };
  if (!allowed.length) return { ok: true, state, value: { kind: 'not-allowed', why: 'A parent or guardian needs to agree first. Ask them, or the church office.' } };
  if (allowed.length === 1) return { ok: true, state, value: { kind: 'one', account: allowed[0] } };
  return { ok: true, state, value: { kind: 'many', firstNames: allowed.map((a) => ({ userId: a.userId, firstName: a.firstName })) } };
}

export type CheckAnswer = { kind: 'dob'; value: string } | { kind: 'membership'; value: string } | { kind: 'invite'; value: string };
/** Sample invitation codes from the church office. */
export const SAMPLE_INVITES: Record<string, string> = { 'u-m-kwame': 'GF-INVITE-7Q2' };

/** One more detail on first sign in. Never says which detail was wrong. After 3 failures the office is asked to help. */
export function firstTimeCheck(s: SignInState, userId: string, answer: CheckAnswer, now: string): Out<'passed' | 'office'> {
  const a = MEMBER_ACCOUNTS.find((x) => x.userId === userId);
  if (!a) return { ok: false, state: s, why: 'We could not confirm this.' };
  if ((s.checkFails[userId] ?? 0) >= CHECK_ATTEMPTS) return { ok: true, state: s, value: 'office' };
  const v = answer.value.trim().toUpperCase().replace(/\s+/g, '');
  const right = answer.kind === 'dob' ? answer.value === a.dob : answer.kind === 'membership' ? !!a.membershipNo && v === a.membershipNo.toUpperCase() : SAMPLE_INVITES[userId] === v;
  if (right) return { ok: true, state: { ...s, checked: { ...s.checked, [userId]: true }, checkFails: { ...s.checkFails, [userId]: 0 } }, value: 'passed' };
  const fails = (s.checkFails[userId] ?? 0) + 1;
  const next = { ...s, checkFails: { ...s.checkFails, [userId]: fails } };
  if (fails >= CHECK_ATTEMPTS) return { ok: true, state: { ...next, officeRequests: [...next.officeRequests, { userId, at: now }] }, value: 'office' };
  return { ok: false, state: next, why: 'We could not confirm this. Check and try again, or choose another detail.' };
}

const WEAK = ['000000', '111111', '123456', '654321', '121212'];
export function setPin(s: SignInState, userId: string, pin: string): Out<true> {
  if (!/^\d{6}$/.test(pin)) return { ok: false, state: s, why: 'Use 6 numbers.' };
  if (WEAK.includes(pin) || /^(\d)\1+$/.test(pin)) return { ok: false, state: s, why: 'Choose a PIN that is harder to guess.' };
  // SERVER: stored hashed, never logged.
  return { ok: true, state: { ...s, pins: { ...s.pins, [userId]: pin }, pinFails: { ...s.pinFails, [userId]: 0 } }, value: true };
}

export function checkPin(s: SignInState, userId: string, pin: string): Out<true> {
  const fails = s.pinFails[userId] ?? 0;
  if (fails >= PIN_ATTEMPTS) return { ok: false, state: s, why: 'Too many tries. Sign in again with a code.' };
  if (s.pins[userId] && s.pins[userId] === pin) return { ok: true, state: { ...s, pinFails: { ...s.pinFails, [userId]: 0 } }, value: true };
  const left = PIN_ATTEMPTS - fails - 1;
  return { ok: false, state: { ...s, pinFails: { ...s.pinFails, [userId]: fails + 1 } }, why: left > 0 ? `That PIN is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many tries. Sign in again with a code.' };
}

/* ---------------- Session ---------------- */

export interface MemberSession {
  userId: string;
  device: string;
  trusted: boolean;
  signedInAt: string;
  lastActive: string;
}

/** A trusted phone stays signed in for 30 days. */
export const sessionExpired = (m: MemberSession, now: string) => mins(m.signedInAt, now) > (m.trusted ? TRUSTED_DAYS * 1440 : 12 * 60);
/** After 5 minutes away, ask for the PIN. */
export const needsPin = (m: MemberSession, now: string) => mins(m.lastActive, now) > AWAY_MINUTES;

export function addDevice(s: SignInState, userId: string, device: { id: string; name: string }, now: string): SignInState {
  const list = (s.devices[userId] ?? []).filter((d) => d.id !== device.id);
  return { ...s, devices: { ...s.devices, [userId]: [{ ...device, lastSeen: now }, ...list] } };
}
export const signOutDevice = (s: SignInState, userId: string, deviceId: string): SignInState => ({ ...s, devices: { ...s.devices, [userId]: (s.devices[userId] ?? []).filter((d) => d.id !== deviceId) } });
