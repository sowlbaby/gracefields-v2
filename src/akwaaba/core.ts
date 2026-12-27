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
  /** 13 to 17: the parent or guardian we contact instead (F7). */
  guardianName: string;
  guardianPhone: string;
  /** F9: at camp, conventions and outreach the event is the source. */
  event: string;
  /** AK6: the visitor wrote a request on the phone and it was sent. The words are never kept here. */
  prayerSent: boolean;
  /** "I would like to see a pastor today". */
  seePastor: boolean;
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
  guardianName: '',
  guardianPhone: '',
  event: '',
  prayerSent: false,
  seePastor: false,
});

/** "Add family member" keeps phone, area and how they heard, links to the person just saved, and skips the number page. */
export function familyDraft(from: Pick<Draft, 'phone' | 'noPhone' | 'area' | 'source' | 'invitedBy'>, parentKey: string): Draft {
  return { ...emptyDraft(), page: 2, phone: from.phone, noPhone: from.noPhone, area: from.area, source: from.source, invitedBy: from.invitedBy, parentKey };
}

export type DraftField = 'phone' | 'first' | 'whatsapp' | 'age' | 'guardian' | 'contact';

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
    else if (d.ageGroup === 'youth' && !d.parentKey && !phoneComplete(d.guardianPhone)) e.guardian = 'err.youthPhone';
  }
  // A child is recorded through the parent and never contacted, so there is nothing to ask.
  // F6: with no phone the only way to reach them is through the person who invited them, and only if they agree.
  if (page === 3 && d.ageGroup !== 'child') {
    if (d.noPhone && d.ageGroup === 'adult') {
      if (d.invitedBy.trim() && !d.contact) e.contact = 'err.contact';
    } else if (!d.contact) e.contact = 'err.contact';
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

/** "7:00 AM" from an ISO time, on this phone's clock. */
export const clock = (iso: string) => {
  const d = new Date(iso);
  return time12(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`);
};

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
  /** Who registered them, for "Already recorded by …". */
  addedBy?: string;
  /** A visitor from another branch: the visit is recorded here, the home branch stays. */
  homeBranch?: string;
  /** 13 to 17: messages and follow up go to this parent or guardian, never to the young person. */
  guardianName?: string;
  guardianPhone?: string;
  /** Shares a number with these people, so they are linked as one family (F8). */
  familyOf?: string[];
  /** A similar name is already on file: the Church Secretary reviews it. Never merged here. */
  review?: string;
  /** The contact choice as the visitor answered it: the wording, its version and the time (audit). */
  consentText?: string;
  consentVersion?: number;
  /** F6: no phone, so they agreed to be reached through the person who invited them. */
  viaInviter?: boolean;
  /** When the welcome message goes (quiet hours move it to the morning). */
  smsAt?: string;
  /** The welcome message failed: the number is to be checked. */
  checkNumber?: boolean;
  /** F9: the camp, convention or outreach they came from. */
  event?: string;
  /** Coded number kept after sending, so the phone can still say "already welcomed today". */
  code?: string;
  /** Saved offline without a way to check the number: matched by the server after sending. */
  toCheck?: boolean;
  /** Registered on another phone too: the server kept one person and one visit. */
  repeat?: boolean;
  /** The pastor on duty was told: name and place only. */
  seePastor?: boolean;
  /** Came in from the visitor's own form or the tablet desk. */
  via?: 'qr' | 'desk' | 'paper';
  /** Same day corrections: when, by whom, which fields. */
  edits?: { at: string; by: string; fields: string[] }[];
  /** "Added by mistake": hidden from lists and counts, never deleted. */
  hidden?: { reason: string; by: string; at: string };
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
  // One message, to an adult visitor only: never start messages with a young person (F7).
  if (r.contact !== 'yes' || r.ageGroup !== 'adult' || r.noPhone) return 'none';
  if (!r.channels.some((c) => c === 'sms' || c === 'whatsapp')) return 'none';
  const inQuiet = quiet.start <= quiet.end ? hhmm >= quiet.start && hhmm < quiet.end : hhmm >= quiet.start || hhmm < quiet.end;
  return inQuiet ? 'held' : 'queued';
}

/* ---------------- Needs attention ---------------- */

export function attention(rows: AkRecord[]) {
  return {
    waiting: rows.filter((r) => r.status === 'waiting').length,
    toCheck: rows.filter((r) => r.toCheck).length,
    repeats: rows.filter((r) => r.repeat).length,
    noOwner: rows.filter((r) => r.status !== 'waiting' && !r.owner).length,
    pastor: rows.filter((r) => r.seePastor).length,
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
  /** Days of earlier visits, yyyy-mm-dd. */
  visitDays?: string[];
  branch?: string;
  area?: string;
  whatsapp?: string;
  /** For someone already recorded today: who did it, and when. */
  addedBy?: string;
  addedAt?: string;
  /** From the offline pack: a coded number instead of the number itself. */
  code?: string;
  fromPack?: { hasArea: boolean };
}

/** One row per person: the same person can be on today's list and on file. */
export function dedupeKnown(list: Known[]): Known[] {
  const seen = new Set<string>();
  return list.filter((k) => {
    const id = `${normName(k.name)}|${localPhone(k.phone)}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** Everyone who shares this number. Several people can: each is shown by first name. Never merged automatically (F8). */
export function matchPhone(phone: string, known: Known[], code?: (p: string) => string): Known[] {
  const l = localPhone(phone);
  if (!phoneComplete(l)) return [];
  const c = code?.(l);
  return known.filter((k) => (k.phone ? localPhone(k.phone) === l : !!c && k.code === c));
}

/** Oldest first, so records reach the server in the order they were taken. */
export const sendOrder = (rows: AkRecord[]) => rows.filter((r) => r.status === 'waiting' && !r.sample).sort((a, b) => a.at.localeCompare(b.at));

/* ---------------- Result (AK5) ---------------- */

/** What the result screen shows. */
export interface Outcome {
  record: AkRecord;
  /** More people recorded in the same tap, e.g. a family on one phone. */
  others?: AkRecord[];
  mode: 'new' | 'returning' | 'already' | 'member';
  regular?: boolean;
}

/** Says only what is true: offline means saved on this phone, never "sent". */
export function resultLines(o: Outcome, parentName?: string): string[] {
  const r = o.record;
  if (o.mode === 'member') return [t('done.member')];
  if (o.mode === 'already') return [t('done.already', { name: r.first })];
  const lines: string[] = [];
  if (o.mode === 'returning' && !o.others?.length) lines.push(o.regular ? t('done.regular', { n: r.visit }) : t('done.visit', { n: r.visit }));
  if (o.mode === 'returning' && o.others?.length) lines.push(t('done.visits', { n: o.others.length + 1 }));
  if (r.status === 'waiting') return [...lines, t('done.offline'), ...(r.toCheck ? [t('done.toCheck')] : [])];
  if (r.repeat) return [...lines, t('done.repeat', { name: r.first })];
  if (r.ageGroup === 'child') return [...lines, parentName ? t('done.child', { parent: parentName }) : t('done.noContact')];
  if (r.contact === 'no') return [...lines, t('done.noContact')];
  if (r.owner) lines.push(r.viaInviter ? t('done.ownerInviter', { owner: r.owner.split(' ')[0], inviter: r.invitedBy }) : t(contactTarget(r) === 'parent' ? 'done.ownerParent' : 'done.owner', { owner: r.owner.split(' ')[0] }));
  if (r.sms === 'queued') lines.push(t('done.message'));
  if (r.sms === 'held') lines.push(t('done.quiet', { time: r.smsAt ? clock(r.smsAt) : '7:00 AM' }));
  if (r.review) lines.push(t('done.review'));
  return lines;
}


/* ---------------- Returning visitor (AK4) ---------------- */

/** "8 December" from "2026-12-08". */
export function dayLabel(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

/** What this visit will be: the number, when they last came, and whether it makes them a regular visitor. */
export function returning(k: Known, today: string, needed = 3) {
  const days = countVisit(k.visitDays ?? [], today);
  const before = (k.visitDays ?? []).filter((d) => d < today).sort();
  const visit = k.hereToday ? k.visits : Math.max(k.visits + 1, days.length);
  return { visit, last: before.length ? before[before.length - 1] : undefined, regular: !k.hereToday && (isRegular(days, today, needed) || (!k.visitDays && visit === needed)) };
}

/** Only visitors not yet recorded today get a visit. A member checks in instead and never becomes a visitor (check 10). */
export const recordable = (ks: Known[]) => ks.filter((k) => k.kind === 'visitor' && !k.hereToday);

/** Ask once, only for what is missing: area, and WhatsApp when they have a phone. */
export const missingOf = (k: Known) => (k.fromPack ? { area: !k.fromPack.hasArea, whatsapp: false } : { area: !k.area, whatsapp: !!k.phone && !k.whatsapp });

/* ---------------- Duplicates (F8) ---------------- */

const TITLES = /^(mr|mrs|ms|miss|dr|rev|nana|sis|bro|deacon|elder|pastor)\.?\s+/;
export const normName = (n: string) => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(TITLES, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/** Same person, typed a little differently: "Ama Serwaa" and "Ama Serwah", or the names swapped. */
export function similarName(a: string, b: string): boolean {
  const x = normName(a);
  const y = normName(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const xs = x.split(' ');
  const ys = y.split(' ');
  if (xs.length > 1 && [...xs].sort().join(' ') === [...ys].sort().join(' ')) return true;
  // Both names are needed: a shared first name alone is not a match.
  if (xs.length < 2 || ys.length < 2) return false;
  return distance(x, y) <= Math.max(1, Math.floor(Math.min(x.length, y.length) / 8));
}

/**
 * F8. Same phone and a similar name: ask the usher. Same phone and a different name: family.
 * A similar name only: save, and the Church Secretary reviews it. Nothing is ever merged here.
 */
export function duplicates(d: Pick<Draft, 'first' | 'last' | 'phone' | 'noPhone'>, known: Known[], code?: (p: string) => string) {
  const name = `${d.first} ${d.last}`.trim();
  const samePhone = d.noPhone ? [] : matchPhone(d.phone, known, code);
  const ask = samePhone.filter((k) => similarName(k.name, name));
  const family = samePhone.filter((k) => !ask.includes(k));
  const review = known.filter((k) => !samePhone.includes(k) && k.kind === 'visitor' && similarName(k.name, name));
  return { ask, family, review };
}

/* ---------------- Who we contact (F5, F7) ---------------- */

/** The visitor, their parent or guardian (under 18), or nobody. An adult is never given a direct task for a young person. */
export function contactTarget(r: Pick<AkRecord, 'contact' | 'ageGroup' | 'guardianPhone' | 'parentKey'>): 'visitor' | 'parent' | 'none' {
  if (r.contact === 'no') return 'none';
  if (r.ageGroup === 'child') return r.parentKey ? 'parent' : 'none';
  if (r.ageGroup === 'youth') return r.guardianPhone || r.parentKey ? 'parent' : 'none';
  return 'visitor';
}

/* ---------------- After save (Part 4) ---------------- */

/** The morning end of quiet hours after `at`, so a late night service's message goes at 7:00 AM. */
export function sendAt(atIso: string, quiet: { start: string; end: string }): string {
  const at = new Date(atIso);
  const hm = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  const inQuiet = quiet.start <= quiet.end ? hm >= quiet.start && hm < quiet.end : hm >= quiet.start || hm < quiet.end;
  if (!inQuiet) return atIso;
  const [h, m] = quiet.end.split(':').map(Number);
  const out = new Date(at);
  out.setHours(h, m, 0, 0);
  if (out <= at) out.setDate(out.getDate() + 1);
  return out.toISOString();
}

export interface FollowRules {
  firstContactHours: number;
  attempts: number;
  escalateTo: string;
  escalateThen: string;
}

export interface NextSteps {
  owner: string;
  /** F3. No task when they said No (F5), or for a child who is followed up through the parent's record. */
  task?: { dueAt: string; callBy: string; attempts: number; to: 'visitor' | 'parent' | 'inviter'; chain: string[] };
  message: { state: SmsState; at?: string };
  /** F4: what a regular visitor is offered next. */
  pathway?: string[];
}

/**
 * Everything that follows a save (F1 to F5, F10). SERVER: the server runs these steps; the phone shows
 * the same plan so the usher can say what happens next.
 */
export function nextSteps(r: AkRecord, rules: FollowRules, opts: { regular?: boolean; homecell?: string } = {}): NextSteps {
  const owner = r.owner;
  const to = contactTarget(r);
  const opened = Date.parse(r.at);
  const hours = (h: number) => new Date(opened + h * 3_600_000).toISOString();
  const reachable = r.contact === 'yes' || (r.contact === 'kept' && to !== 'none');
  const task = reachable && (to !== 'none' || r.viaInviter)
    ? { dueAt: hours(rules.firstContactHours), callBy: hours(Math.min(48, rules.firstContactHours)), attempts: rules.attempts, to: r.viaInviter ? 'inviter' as const : to === 'parent' ? 'parent' as const : 'visitor' as const, chain: [owner || rules.escalateTo, rules.escalateTo, rules.escalateThen] }
    : undefined;
  const pathway = opts.regular ? ['Sherfields told', 'Offer New Members Class', opts.homecell ? `Homecell: ${opts.homecell}` : 'Homecell by area'] : undefined;
  return { owner, task, message: { state: r.visit > 1 ? 'none' : r.sms, at: r.smsAt }, pathway };
}
