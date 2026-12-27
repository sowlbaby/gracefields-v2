import { AkSession, Channel, Draft, emptyDraft, localPhone, pageErrors, Page } from './core';
import type { PrayerChoice } from './prayer';

/**
 * AK7 and AK8: each service has its own QR code, and the visitor fills the same 3 pages on their own phone
 * with no sign in. The answer is always the same, whether or not the number is known. Matching happens on
 * the server after the form is sent.
 */

const HOUR = 3_600_000;

/** A short code for one service on one day. SERVER: signed with the branch's key so it cannot be guessed. */
export function qrToken(sessionId: string, day: string, salt = 'gfc-hello'): string {
  const s = `${salt}:${sessionId}:${day}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += abc[h % abc.length];
    h = (Math.floor(h / abc.length) ^ Math.imul(h, 2654435761)) >>> 0;
  }
  return out;
}

/** The code works from 1 hour before the service starts until 2 hours after it closes. */
export function qrWindow(s: Pick<AkSession, 'start' | 'closes'>, day: string): { from: Date; until: Date } {
  const at = (hhmm: string) => new Date(`${day}T${hhmm}:00`);
  return { from: new Date(at(s.start).getTime() - HOUR), until: new Date(at(s.closes).getTime() + 2 * HOUR) };
}

const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Which service a scanned code belongs to, if it is valid now: from 1 hour before to 2 hours after, or
 * while the service lead has it marked Open (a service that runs late keeps its code).
 */
export function qrSession(token: string, sessions: AkSession[], now = new Date()): AkSession | null {
  const day = dayOf(now);
  for (const s of sessions) {
    if (qrToken(s.id, day) !== token.toUpperCase()) continue;
    const w = qrWindow(s, day);
    return s.status === 'Open' || (now >= w.from && now <= w.until) ? s : null;
  }
  return null;
}

/** The link printed under the code. */
export const helloPath = (token: string) => `/hello/${token}`;

/* ---------------- The visitor's own form ---------------- */

export interface HelloDraft extends Draft {
  prayerText: string;
  prayerPrivacy: PrayerChoice;
}

export const emptyHello = (): HelloDraft => ({ ...emptyDraft(), prayerText: '', prayerPrivacy: 'pastors' });

/** Same rules as the usher's form, except a child cannot fill it alone. */
export function helloErrors(d: HelloDraft, page: Page) {
  const e = pageErrors(d, page);
  if (page === 2 && d.ageGroup === 'child') e.age = 'err.childSelf';
  // Spoken to the visitor. 13 to 17 are reached through the parent, so no way of contact is asked.
  if (e.contact === 'err.channels') e.contact = d.ageGroup === 'youth' ? undefined : 'err.channelsSelf';
  if (e.contact === 'err.contact') e.contact = 'err.contactSelf';
  // No phone: the form does not ask about contact at all, so nothing can be missing.
  if (!e.contact || d.noPhone) delete e.contact;
  return e;
}

/** Where the visitor's own form and the tablet desk drop what they send. SERVER: the public form's POST. */
export const INBOX_KEY = 'gf_akwaaba_inbox_v1';
export const INBOX_EVENT = 'gf-akwaaba-inbox';

/** The one reply, for every outcome: new, known, member, or turned away as a robot. */
export const HELLO_REPLY = 'hello.thanks' as const;

export interface HelloSubmission {
  key: string;
  at: string;
  sessionId: string;
  via: 'qr' | 'desk';
  first: string;
  last: string;
  phone: string;
  noPhone: boolean;
  whatsapp: string;
  area: string;
  ageGroup: 'adult' | 'youth';
  guardianName?: string;
  guardianPhone?: string;
  source: string;
  invitedBy: string;
  event?: string;
  contact: 'yes' | 'no';
  channels: Channel[];
  prayerText?: string;
  prayerPrivacy?: PrayerChoice;
  seePastor?: boolean;
}

export function toSubmission(d: HelloDraft, o: { key: string; at: string; sessionId: string; via: 'qr' | 'desk' }): HelloSubmission {
  const youth = d.ageGroup === 'youth';
  return {
    ...o,
    first: d.first.trim(), last: d.last.trim(), phone: d.noPhone ? '' : localPhone(d.phone), noPhone: d.noPhone,
    whatsapp: d.noPhone || d.whatsappSame ? '' : localPhone(d.whatsapp), area: d.area.trim(), ageGroup: youth ? 'youth' : 'adult',
    guardianName: youth ? d.guardianName.trim() || undefined : undefined, guardianPhone: youth ? localPhone(d.guardianPhone) : undefined,
    source: d.source, invitedBy: d.invitedBy.trim(), event: d.source === 'Event' && d.event.trim() ? d.event.trim() : undefined,
    contact: d.contact === 'yes' && !d.noPhone ? 'yes' : 'no', channels: d.contact === 'yes' && !d.noPhone ? d.channels : [],
    prayerText: d.prayer && d.prayerText.trim() ? d.prayerText.trim() : undefined, prayerPrivacy: d.prayer && d.prayerText.trim() ? d.prayerPrivacy : undefined,
    seePastor: d.seePastor || undefined,
  };
}

/* ---------------- Robots and rate limits ---------------- */

/**
 * Quiet checks that never trouble a real person: a field only robots fill, and a form finished faster
 * than a person can type. SERVER: the same checks again, plus a limit per address.
 */
export function looksHuman(o: { trap: string; startedAt: number; now: number }): boolean {
  return !o.trap && o.now - o.startedAt >= 4000;
}

/** At most 5 forms from one device in 10 minutes. A family of five fits; a flood does not. */
export function underLimit(sentAt: number[], now: number, max = 5, minutes = 10): boolean {
  return sentAt.filter((t) => now - t < minutes * 60_000).length < max;
}
