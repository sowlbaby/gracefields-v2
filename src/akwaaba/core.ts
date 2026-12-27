/**
 * Akwaaba (welcome ministry) on the phone: the rules behind Home, service choice and Register.
 * Pure functions, so the screens stay simple and the checks in Part 8 can test them directly.
 * SERVER: role, branch, service and time are checked again on the server; these rules mirror it.
 */
import { AkKey, t } from './i18n';

export type AgeGroup = 'adult' | 'youth' | 'child';
export type Channel = 'call' | 'sms' | 'whatsapp';
export type ContactAnswer = 'yes' | 'no' | '';

/** How a visitor heard about the church, in the order the usher sees them. */
export const SOURCES = ['Friend or family', 'Social media', 'Radio', 'Flyer', 'Walked in', 'Event', 'Other'] as const;
export const AGE_GROUPS: { id: AgeGroup; label: string }[] = [
  { id: 'adult', label: 'Adult' },
  { id: 'youth', label: 'Youth (13 to 17)' },
  { id: 'child', label: 'Child' },
];
export const CHANNELS: { id: Channel; label: string }[] = [
  { id: 'call', label: 'Call' },
  { id: 'sms', label: 'SMS' },
  { id: 'whatsapp', label: 'WhatsApp' },
];
/** Quick chips on the Area step; the full list comes from Settings. */
export const QUICK_AREA_COUNT = 6;

/* ---------------- Phone numbers ---------------- */

/** A Ghana number in its local 10 digit form: "+233 24 000 0000", "233240000000" and "24 000 0000" all become "0240000000". */
export function localPhone(raw: string): string {
  const d = raw.replace(/\D/g, '');
  if (d.startsWith('233') && d.length === 12) return `0${d.slice(3)}`;
  if (d.length === 9 && !d.startsWith('0')) return `0${d}`;
  return d;
}

export const phoneComplete = (raw: string) => /^0\d{9}$/.test(localPhone(raw));

/** "0240000000" as "024 000 0000". */
export function formatPhone(raw: string): string {
  const l = localPhone(raw);
  return /^0\d{9}$/.test(l) ? `${l.slice(0, 3)} ${l.slice(3, 6)} ${l.slice(6)}` : raw.trim();
}

/* ---------------- The draft ---------------- */

export type Page = 1 | 2 | 3;

export interface Draft {
  page: Page;
  phone: string;
  noPhone: boolean;
  first: string;
  last: string;
  title: string;
  whatsappSame: boolean;
  whatsapp: string;
  area: string;
  ageGroup: AgeGroup;
  source: string;
  invitedBy: string;
  contact: ContactAnswer;
  channels: Channel[];
  introduce: boolean;
  prayer: boolean;
  /** Set by "Add family member": the record this person is linked to. */
  parentKey: string;
}

export const emptyDraft = (): Draft => ({
  page: 1,
  phone: '',
  noPhone: false,
  first: '',
  last: '',
  title: '',
  whatsappSame: true,
  whatsapp: '',
  area: '',
  ageGroup: 'adult',
  source: '',
  invitedBy: '',
  // Nothing is chosen for the visitor in advance.
  contact: '',
  channels: [],
  introduce: false,
  prayer: false,
  parentKey: '',
});

/** "Add family member" keeps phone, area and how they heard, links to the person just saved, and skips the number page. */
export function familyDraft(from: Pick<Draft, 'phone' | 'noPhone' | 'area' | 'source' | 'invitedBy'>, parentKey: string): Draft {
  return { ...emptyDraft(), page: 2, phone: from.phone, noPhone: from.noPhone, area: from.area, source: from.source, invitedBy: from.invitedBy, parentKey };
}

export type DraftField = 'phone' | 'first' | 'whatsapp' | 'age' | 'contact';

/**
 * Plain word errors for one page (as wording keys), shown beside the field. Required: name, the contact
 * answer, and the phone unless "No phone". Under 13 only through a parent (F7); 13 to 17 need a parent's number.
 */
export function pageErrors(d: Draft, page: Page): Partial<Record<DraftField, AkKey>> {
  const e: Partial<Record<DraftField, AkKey>> = {};
  if (page === 1 && !d.noPhone && !phoneComplete(d.phone)) e.phone = 'err.phone';
  if (page === 2) {
    if (!d.first.trim()) e.first = 'err.first';
    if (!d.noPhone && !d.whatsappSame && d.whatsapp.trim() && !phoneComplete(d.whatsapp)) e.whatsapp = 'err.whatsapp';
    if (d.ageGroup === 'child' && !d.parentKey) e.age = 'err.child';
    else if (d.ageGroup === 'youth' && d.noPhone) e.age = 'err.youthPhone';
  }
  // A child is recorded through the parent and never contacted, so there is nothing to ask.
  if (page === 3 && d.ageGroup !== 'child') {
    if (!d.contact) e.contact = 'err.contact';
    else if (d.contact === 'yes' && !d.channels.length) e.contact = 'err.channels';
  }
  return e;
}

/** The first page with a problem, so Save can send the usher straight to it. */
export function firstInvalidPage(d: Draft): Page | null {
  for (const p of [1, 2, 3] as Page[]) if (Object.keys(pageErrors(d, p)).length) return p;
  return null;
}

const DRAFT_KEY = 'gf_akwaaba_draft_v1';
const dayOf = (iso: string) => iso.slice(0, 10);

/** Typed details survive a dropped call, a locked phone or going back. Only today's draft comes back. */
export function loadDraft(now = new Date()): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { day: string; draft: Draft };
    if (saved.day !== dayOf(now.toISOString())) return null;
    return { ...emptyDraft(), ...saved.draft };
  } catch {
    return null;
  }
}
export function saveDraft(d: Draft, now = new Date()) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ day: dayOf(now.toISOString()), draft: d }));
  } catch {
    /* private window: the form still works, it just cannot survive a reload */
  }
}
export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* nothing to clear */
  }
}
/** A draft worth keeping: anything typed beyond the empty form. */
export const draftHasContent = (d: Draft) => !d.parentKey && !!(d.phone || d.first || d.last || d.area || d.source || d.contact || d.noPhone);

/* ---------------- Service choice (AK2) ---------------- */

export interface AkSession {
  id: string;
  name: string;
  start: string;
  closes: string;
  branch: string;
  status: string;
}

/** Sessions open now in this branch. SERVER: picked by branch and the clock; the sample marks open sessions directly. */
export const openSessions = (all: AkSession[], branch: string) => all.filter((s) => s.branch === branch && s.status === 'Open');

const SESSION_KEY = 'gf_akwaaba_session_v1';
export function storedSessionId(now = new Date()): string | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { day: string; id: string };
    return v.day === dayOf(now.toISOString()) ? v.id : null;
  } catch {
    return null;
  }
}
export function storeSessionId(id: string, now = new Date()) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ day: dayOf(now.toISOString()), id }));
  } catch {
    /* asked again next time */
  }
}

/** One open session is picked for the usher; with two, the usher is asked once and the answer is kept for the day. */
export function chooseSession(open: AkSession[], storedId: string | null): AkSession | null {
  if (open.length === 1) return open[0];
  return open.find((s) => s.id === storedId) ?? null;
}

/** "4:00 PM" from "16:00". */
export function time12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/* ---------------- Home ---------------- */

export function greeting(now = new Date()): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** "12 visitors today. 9 first time, 3 returning." */
export function todayLine(rows: { visitCount: number }[]): string {
  const first = rows.filter((r) => r.visitCount <= 1).length;
  const back = rows.length - first;
  if (!rows.length) return '';
  return `${rows.length} ${rows.length === 1 ? 'visitor' : 'visitors'} today. ${first} first time, ${back} returning.`;
}

/* ---------------- The record on this phone ---------------- */

export type SendState = 'sent' | 'waiting' | 'failed' | 'check';
/** Welcome message: none (no consent, a child, or no phone), held for quiet hours, queued, sent or failed. */
export type SmsState = 'none' | 'held' | 'queued' | 'sent' | 'failed';

export interface AkRecord {
  /** Unique per record, made on the phone, so a resend never makes a second visitor. */
  key: string;
  /** Time of registration, kept when it is sent later. */
  at: string;
  sessionId: string;
  first: string;
  last: string;
  title?: string;
  phone: string;
  noPhone: boolean;
  whatsapp: string;
  area: string;
  ageGroup: AgeGroup;
  source: string;
  invitedBy: string;
  /** "kept" on a returning visit: their earlier answer stands until they change it. */
  contact: 'yes' | 'no' | 'kept';
  channels: Channel[];
  introduce: boolean;
  prayer: boolean;
  /** Outreach owner's name; empty only until the record reaches the server. */
  owner: string;
  /** 1 for a first visit. */
  visit: number;
  status: SendState;
  sms: SmsState;
  parentKey?: string;
  /** The number belongs to a member: To check, never merged. */
  member?: boolean;
  sample?: boolean;
}

export const newKey = (now = new Date()) => `ak-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/* ---------------- Owner (F2) ---------------- */

export interface OutreachPerson {
  name: string;
  areas: string[];
  away?: boolean;
}

/**
 * By area, then whoever has the fewest open tasks; people who are away are skipped. With nobody left,
 * the Outreach lead. A visitor is never left without an owner. SERVER: the server makes the final pick.
 */
export function pickOwner(area: string, team: OutreachPerson[], openTasks: Record<string, number>, lead: string): string {
  const a = area.trim().toLowerCase();
  const near = team.filter((p) => !p.away && p.areas.some((x) => x.toLowerCase() === a));
  if (!near.length) return lead;
  return [...near].sort((x, y) => (openTasks[x.name] ?? 0) - (openTasks[y.name] ?? 0) || x.name.localeCompare(y.name))[0].name;
}

/* ---------------- Visits (F4) ---------------- */

/** A visit counts once a day, however many times the person is registered that day. */
export function countVisit(days: string[], today: string): string[] {
  return days.includes(today) ? days : [...days, today];
}

/** Regular visitor after {needed} visits inside {weeks} weeks. */
export function isRegular(days: string[], today: string, needed = 3, weeks = 8): boolean {
  const from = Date.parse(today) - weeks * 7 * 86_400_000;
  return days.filter((d) => Date.parse(d) > from && d <= today).length >= needed;
}

/* ---------------- Welcome message (F5, F10) ---------------- */

export function welcomeSms(first: string, branch: string, phone: string): string {
  return `Akwaaba, ${first}! Thank you for worshipping with us at Gracefields Chapel, ${branch}. We hope to see you again. Call ${phone} for any help.`;
}

/** No consent means no SMS, no WhatsApp and no call task. Children are never messaged. Quiet hours hold the message. */
export function smsFor(r: Pick<AkRecord, 'contact' | 'channels' | 'ageGroup' | 'noPhone'>, hhmm: string, quiet: { start: string; end: string }): SmsState {
  if (r.contact !== 'yes' || r.ageGroup === 'child' || r.noPhone) return 'none';
  if (!r.channels.some((c) => c === 'sms' || c === 'whatsapp')) return 'none';
  const inQuiet = quiet.start <= quiet.end ? hhmm >= quiet.start && hhmm < quiet.end : hhmm >= quiet.start || hhmm < quiet.end;
  return inQuiet ? 'held' : 'queued';
}

/* ---------------- Needs attention ---------------- */

export function attention(rows: AkRecord[]) {
  return {
    waiting: rows.filter((r) => r.status === 'waiting').length,
    noOwner: rows.filter((r) => r.status !== 'waiting' && !r.owner).length,
    pastor: rows.filter((r) => r.prayer).length,
    smsFailed: rows.filter((r) => r.sms === 'failed').length,
  };
}

/* ---------------- Matching a number (AK3 page 1) ---------------- */

export interface Known {
  id: string;
  first: string;
  name: string;
  phone: string;
  kind: 'visitor' | 'member';
  visits: number;
  hereToday: boolean;
}

/** Everyone who shares this number. Several people can: each is shown by first name. Never merged automatically (F8). */
export function matchPhone(phone: string, known: Known[]): Known[] {
  const l = localPhone(phone);
  if (!phoneComplete(l)) return [];
  return known.filter((k) => localPhone(k.phone) === l);
}

/** Oldest first, so records reach the server in the order they were taken. */
export const sendOrder = (rows: AkRecord[]) => rows.filter((r) => r.status === 'waiting' && !r.sample).sort((a, b) => a.at.localeCompare(b.at));

/* ---------------- Result (AK5) ---------------- */

/** What the result screen shows. */
export interface Outcome {
  record: AkRecord;
  mode: 'new' | 'returning' | 'already';
  regular?: boolean;
}

/** Says only what is true: offline means saved on this phone, never "sent". */
export function resultLines(o: Outcome, parentName?: string): string[] {
  const r = o.record;
  if (o.mode === 'already') return [t('done.already', { name: r.first })];
  const lines: string[] = [];
  if (o.mode === 'returning') lines.push(o.regular ? t('done.regular', { n: r.visit }) : t('done.visit', { n: r.visit }));
  if (r.status === 'waiting') return [...lines, t('done.offline')];
  if (r.ageGroup === 'child') return [...lines, parentName ? t('done.child', { parent: parentName }) : t('done.noContact')];
  if (r.contact === 'no') return [...lines, t('done.noContact')];
  if (r.owner) lines.push(t('done.owner', { owner: r.owner.split(' ')[0] }));
  if (r.sms === 'queued') lines.push(t('done.message'));
  if (r.sms === 'held') lines.push(t('done.quiet'));
  return lines;
}

