import { USER_BY_ID } from '../settings/people';
import { BranchId, DemoUser } from '../settings/types';
import { canViewCare, CareCtx, isBranchPastor, isResidentPastor, onPrayerTeam, visibleCare } from './access';
import { CareCase, CareStore, PRIVACY_RANK, PrayerCategory, PrayerRequest, PrayerStatus, PrivacyLevel, RequestSource } from './types';

/**
 * Prayer requests: send, accept or pass on, log contact, answer, close.
 * Every change is checked against canViewCare first. SERVER: the API runs the same checks.
 */

export type Result<T> = { ok: true; store: CareStore; value: T } | { ok: false; why: string };

export interface NewRequest {
  /** Leave out for anonymous. */
  personId?: string;
  personName?: string;
  anonymous: boolean;
  category: PrayerCategory;
  text: string;
  privacy: PrivacyLevel;
  /** The pastor a private request goes to. */
  sentTo?: string;
  wantsContact: boolean;
  contactBy?: PrayerRequest['contactBy'];
  nameInMeetings?: boolean;
  urgent?: boolean;
  source: RequestSource;
  serviceId?: string;
  branchId: BranchId;
}

export const MAX_TEXT = 500;

/** Pastors in a branch, for "Private: only the pastor it was sent to". */
export function branchPastors(users: DemoUser[], branch: BranchId): DemoUser[] {
  return users.filter((u) => u.status === 'Active' && isBranchPastor(u, branch));
}

/** The branch someone works in, for requests they send. */
export function homeBranch(user: DemoUser): BranchId {
  const b = user.assignments.find((a) => a.branchId && a.branchId !== 'hq')?.branchId;
  return (b as BranchId | undefined) ?? 'ahodwo';
}

function nextRef(store: CareStore): string {
  const n = Math.max(100, ...store.requests.map((r) => Number(r.ref.replace(/\D/g, '')) || 0)) + 1;
  return `PR-${String(n).padStart(4, '0')}`;
}

/**
 * Send a request. The sender chooses the privacy level. Anonymous requests keep no name, person,
 * submitter or way to contact them, whatever was passed in. Submitting gives no access afterwards.
 */
export function createRequest(user: DemoUser, input: NewRequest, store: CareStore, now: string): Result<PrayerRequest> {
  const text = input.text.trim();
  if (!text) return { ok: false, why: 'Write a short request.' };
  if (text.length > MAX_TEXT) return { ok: false, why: `Keep it under ${MAX_TEXT} characters.` };
  const anonymous = input.anonymous || input.privacy === 'anonymous';
  if (!anonymous && !input.personName?.trim()) return { ok: false, why: 'Choose who the request is for, or send it anonymously.' };
  if (input.privacy === 'private') {
    const to = input.sentTo ? USER_BY_ID[input.sentTo] : undefined;
    if (!to || !isBranchPastor(to, input.branchId)) return { ok: false, why: 'Choose the pastor it goes to.' };
  }
  const id = `pr-${now.replace(/\D/g, '').slice(0, 14)}-${store.requests.length + 1}`;
  const request: PrayerRequest = {
    kind: 'prayer',
    id,
    ref: nextRef(store),
    branchId: input.branchId,
    category: input.category,
    text,
    privacy: anonymous ? 'anonymous' : input.privacy,
    urgent: !!input.urgent,
    source: input.source,
    serviceId: input.serviceId,
    helperIds: [],
    status: 'Open',
    activity: [{ at: now, by: anonymous ? 'anonymous' : user.id, action: 'Request sent' }],
    consent: [],
    createdAt: now,
    nameInMeetings: anonymous ? false : input.nameInMeetings ?? true,
    wantsContact: anonymous ? false : input.wantsContact,
    ...(anonymous
      ? {}
      : {
          personId: input.personId,
          personName: input.personName!.trim(),
          contactBy: input.wantsContact ? input.contactBy : undefined,
          // Who typed it in. A member writing their own request is the person, not a submitter.
          submittedBy: input.personId && input.personId === user.personId ? undefined : user.id,
        }),
    // Private goes straight to the chosen pastor; everything else waits with the Resident Pastor to assign.
    ...(input.privacy === 'private' && !anonymous ? { sentTo: input.sentTo, ownerId: input.sentTo } : {}),
  };
  return { ok: true, store: { ...store, requests: [request, ...store.requests] }, value: request };
}

const stamp = (r: PrayerRequest, by: string, action: string, now: string): PrayerRequest => ({ ...r, activity: [...r.activity, { at: now, by, action }] });

function update(store: CareStore, r: PrayerRequest): CareStore {
  return { ...store, requests: store.requests.map((x) => (x.id === r.id ? r : x)) };
}

/** Who may assign: the Resident Pastor of the branch, or the owner passing it on. Private requests stay with their pastor. */
export function canAssign(user: DemoUser, r: PrayerRequest, ctx: CareCtx): boolean {
  if (!canViewCare(user, r, ctx) || r.status === 'Closed') return false;
  if (r.privacy === 'private') return false;
  return isResidentPastor(user, r.branchId) || r.ownerId === user.id;
}

/** People a request can be given to: pastors of the branch, plus ministers and deacons there for Prayer team and Pastors only. */
export function assignOptions(users: DemoUser[], r: PrayerRequest): DemoUser[] {
  return users.filter((u) => u.status === 'Active' && u.assignments.some((a) => a.branchId === r.branchId && ['resident-pastor', 'associate-pastor', 'minister', 'deacon'].includes(a.roleId)));
}

export function assign(user: DemoUser, r: PrayerRequest, ownerId: string, store: CareStore, ctx: CareCtx): Result<PrayerRequest> {
  if (!canAssign(user, r, ctx)) return { ok: false, why: 'You cannot assign this request.' };
  const to = USER_BY_ID[ownerId];
  if (!to || !assignOptions(Object.values(USER_BY_ID), r).some((u) => u.id === ownerId)) return { ok: false, why: 'Choose a carer in this branch.' };
  const next = stamp({ ...r, ownerId, acceptedAt: ownerId === user.id ? ctx.now : undefined, nextStep: ownerId === user.id ? r.nextStep : 'Accept or pass on' }, user.id, `Assigned to ${to.name}`, ctx.now);
  return { ok: true, store: update(store, next), value: next };
}

export function accept(user: DemoUser, r: PrayerRequest, store: CareStore, ctx: CareCtx): Result<PrayerRequest> {
  if (r.ownerId !== user.id || r.acceptedAt) return { ok: false, why: 'Nothing to accept.' };
  const next = stamp({ ...r, acceptedAt: ctx.now, nextStep: r.wantsContact ? `Needs a ${r.contactBy === 'Visit' ? 'visit' : 'call'}` : 'Pray', nextDate: r.nextDate ?? ctx.now.slice(0, 10) }, user.id, 'Accepted', ctx.now);
  return { ok: true, store: update(store, next), value: next };
}

/** Pass on: back to the Resident Pastor to give to someone else. Private requests cannot be passed on. */
export function passOn(user: DemoUser, r: PrayerRequest, store: CareStore, ctx: CareCtx): Result<PrayerRequest> {
  if (r.ownerId !== user.id || r.privacy === 'private') return { ok: false, why: 'You cannot pass this on.' };
  const next = stamp({ ...r, ownerId: undefined, acceptedAt: undefined, nextStep: undefined, nextDate: undefined }, user.id, 'Passed on', ctx.now);
  return { ok: true, store: update(store, next), value: next };
}

/** Log a contact in three taps: what you did, how it went, the next date. */
export const CONTACT_WHAT = ['Called', 'Visited', 'Messaged', 'Prayed'] as const;
export const CONTACT_HOW = ['Went well', 'Needs more care', 'Not reached'] as const;
export const CONTACT_NEXT = [
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'Next week', days: 7 },
  { label: 'No date', days: 0 },
] as const;
export interface ContactLog {
  what: (typeof CONTACT_WHAT)[number];
  how: (typeof CONTACT_HOW)[number];
  nextDays: number;
}

const addDays = (iso: string, days: number) => new Date(new Date(iso.slice(0, 10) + 'T12:00:00Z').getTime() + days * 86400000).toISOString().slice(0, 10);

const nextStepFor = (log: ContactLog) => (log.how === 'Not reached' ? `Try again: ${log.what === 'Visited' ? 'visit' : 'call'}` : log.how === 'Needs more care' ? 'Follow up' : 'Check in');

/** Who may act on a request: its owner and helpers (a private request: only its pastor). */
export const canWork = (user: DemoUser, r: PrayerRequest) => r.status !== 'Closed' && (r.ownerId === user.id || (r.privacy !== 'private' && r.helperIds.includes(user.id)));

export function logContact(user: DemoUser, r: PrayerRequest, log: ContactLog, store: CareStore, ctx: CareCtx): Result<PrayerRequest> {
  if (!canWork(user, r)) return { ok: false, why: 'Only the people caring for this can log contact.' };
  const status: PrayerStatus = log.what === 'Prayed' && r.status === 'Open' ? 'Praying' : log.how === 'Not reached' ? r.status : r.status === 'Answered' ? 'Answered' : 'Followed up';
  const next = stamp(
    { ...r, status, acceptedAt: r.acceptedAt ?? (r.ownerId === user.id ? ctx.now : undefined), nextDate: log.nextDays ? addDays(ctx.now, log.nextDays) : undefined, nextStep: log.nextDays ? nextStepFor(log) : undefined },
    user.id,
    `${log.what} · ${log.how}`,
    ctx.now,
  );
  return { ok: true, store: update(store, next), value: next };
}

/** Log a visit or call on a case in the same three taps. Notes stay in the case workspace. */
export function logCaseContact(user: DemoUser, c: CareCase, log: ContactLog, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!canViewCare(user, c, ctx, 'read') || c.status === 'Closed') return { ok: false, why: 'Only the carers on this case can log contact.' };
  const next: CareCase = { ...c, status: c.status === 'New' || c.status === 'Assigned' ? 'Active' : c.status, nextDate: log.nextDays ? addDays(ctx.now, log.nextDays) : undefined, nextStep: log.nextDays ? nextStepFor(log) : 'No date set' };
  return { ok: true, store: { ...store, cases: store.cases.map((x) => (x.id === c.id ? next : x)) }, value: next };
}

export function setStatus(user: DemoUser, r: PrayerRequest, status: PrayerStatus | 'Reopen', store: CareStore, ctx: CareCtx, reason?: string): Result<PrayerRequest> {
  const reopening = status === 'Reopen';
  if (reopening ? !(r.status === 'Closed' && (r.ownerId === user.id || isResidentPastor(user, r.branchId)) && canViewCare(user, r, ctx)) : !canWork(user, r)) return { ok: false, why: 'You cannot change this request.' };
  if (status === 'Closed' && !reason?.trim()) return { ok: false, why: 'Give a short reason for closing.' };
  const to: PrayerStatus = reopening ? 'Open' : status;
  const next = stamp({ ...r, status: to, nextStep: to === 'Closed' || to === 'Answered' ? undefined : r.nextStep, nextDate: to === 'Closed' || to === 'Answered' ? undefined : r.nextDate }, user.id, reopening ? 'Reopened' : to === 'Closed' ? `Closed: ${reason!.trim().slice(0, 80)}` : `Marked ${to.toLowerCase()}`, ctx.now);
  return { ok: true, store: update(store, next), value: next };
}

/** Staff may make a request more private. Less private needs the person's recorded consent. Anonymous never changes. */
export function changePrivacy(user: DemoUser, r: PrayerRequest, level: PrivacyLevel, store: CareStore, ctx: CareCtx, consent?: string): Result<PrayerRequest> {
  if (!canWork(user, r) && !(isResidentPastor(user, r.branchId) && canViewCare(user, r, ctx))) return { ok: false, why: 'You cannot change who sees this.' };
  if (r.privacy === 'anonymous' || level === 'anonymous') return { ok: false, why: 'Anonymous requests cannot change level.' };
  if (level === r.privacy) return { ok: false, why: 'That is already the level.' };
  const less = PRIVACY_RANK[level] < PRIVACY_RANK[r.privacy];
  if (less && !consent?.trim()) return { ok: false, why: 'Making it less private needs the person’s consent, recorded here.' };
  const pastor = level === 'private' ? r.ownerId ?? user.id : undefined;
  if (level === 'private' && pastor && !isBranchPastor(USER_BY_ID[pastor] ?? user, r.branchId)) return { ok: false, why: 'A private request must be with a pastor.' };
  const next = stamp(
    { ...r, privacy: level, sentTo: level === 'private' ? pastor : undefined, ownerId: level === 'private' ? pastor : r.ownerId, helperIds: level === 'private' ? [] : r.helperIds, consent: less ? [...r.consent, { at: ctx.now, what: `Agreed to: ${level === 'team' ? 'Prayer team' : 'Pastors only'}. ${consent!.trim().slice(0, 120)}`, recordedBy: user.id }] : r.consent },
    user.id,
    `Privacy changed`,
    ctx.now,
  );
  return { ok: true, store: update(store, next), value: next };
}

/**
 * The name a viewer sees. Prayer team members who are not caring for it see the name only when
 * the person allowed it in meetings. Anonymous never has a name.
 */
export function displayName(user: DemoUser, r: PrayerRequest, ctx: CareCtx): string {
  if (r.privacy === 'anonymous' || !r.personName) return 'Anonymous';
  const caring = r.ownerId === user.id || r.helperIds.includes(user.id) || isBranchPastor(user, r.branchId);
  if (!caring && onPrayerTeam(user, ctx, r.branchId) && !r.nameInMeetings) return 'Name withheld';
  return r.personName;
}

export const initials = (name: string) => (name === 'Anonymous' || name === 'Name withheld' ? '·' : name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase());

export interface TodayRow {
  id: string;
  kind: 'prayer' | 'case';
  ref: string;
  name: string;
  type: string;
  nextStep: string;
  nextDate?: string;
  urgent: boolean;
  action: 'Accept' | 'Log' | 'Call' | 'Visit';
}

/** PC1: what needs this carer, split into the four Today cards. Only their own items. */
export function todayFor(user: DemoUser, store: CareStore, ctx: CareCtx) {
  const day = ctx.now.slice(0, 10);
  const week = addDays(ctx.now, 7);
  const rows: TodayRow[] = [];
  for (const r of visibleCare(user, store.requests, ctx)) {
    if (r.status === 'Closed' || r.status === 'Answered' || !canWork(user, r)) continue;
    const isNew = r.ownerId === user.id && !r.acceptedAt;
    rows.push({ id: r.id, kind: 'prayer', ref: r.ref, name: displayName(user, r, ctx), type: `${r.category} prayer`, nextStep: r.nextStep ?? (isNew ? 'Accept or pass on' : 'Set a next step'), nextDate: r.nextDate, urgent: r.urgent, action: isNew ? 'Accept' : r.contactBy === 'Visit' ? 'Visit' : r.wantsContact ? 'Call' : 'Log' });
  }
  for (const c of visibleCare(user, store.cases, ctx, 'read')) {
    if (c.status === 'Closed' || !(c.leadId === user.id || c.supportIds.includes(user.id) || ctx.grants.some((g) => g.recordId === c.id && g.userId === user.id))) continue;
    rows.push({ id: c.id, kind: 'case', ref: c.ref, name: c.personName, type: c.type, nextStep: c.nextStep, nextDate: c.nextDate, urgent: c.urgent, action: ['Hospital visit', 'Bereavement'].includes(c.type) ? 'Visit' : 'Log' });
  }
  const byDate = (a: TodayRow, b: TodayRow) => (a.nextDate ?? '9999').localeCompare(b.nextDate ?? '9999');
  const newToYou = rows.filter((r) => r.action === 'Accept');
  const rest = rows.filter((r) => r.action !== 'Accept');
  const needsNow = rest.filter((r) => r.urgent || (r.nextDate !== undefined && r.nextDate < day)).sort(byDate);
  const today = rest.filter((r) => !needsNow.includes(r) && r.nextDate === day);
  const comingUp = rest.filter((r) => !needsNow.includes(r) && r.nextDate !== undefined && r.nextDate > day && r.nextDate <= week).sort(byDate);
  const people = new Set([...needsNow, ...today, ...newToYou].map((r) => r.id)).size;
  return { needsNow, today, newToYou, comingUp, people };
}

/** PC3 filters. Built over visible records only, so filters and counts never reveal hidden ones. */
export interface RequestFilter {
  status?: PrayerStatus | '';
  category?: PrayerCategory | '';
  privacy?: PrivacyLevel | '';
  owner?: string;
  age?: '' | 'week' | 'month' | 'older';
  source?: RequestSource | '';
  branch?: BranchId | '';
}

export function filterRequests(list: PrayerRequest[], f: RequestFilter, now: string): PrayerRequest[] {
  const days = (r: PrayerRequest) => (new Date(now).getTime() - new Date(r.createdAt).getTime()) / 86400000;
  return list.filter(
    (r) =>
      (!f.status || r.status === f.status) &&
      (!f.category || r.category === f.category) &&
      (!f.privacy || r.privacy === f.privacy) &&
      (!f.owner || (f.owner === 'none' ? !r.ownerId : r.ownerId === f.owner)) &&
      (!f.source || r.source === f.source) &&
      (!f.branch || r.branchId === f.branch) &&
      (!f.age || (f.age === 'week' ? days(r) <= 7 : f.age === 'month' ? days(r) > 7 && days(r) <= 30 : days(r) > 30)),
  );
}

/** Settings still stores the older wording; map it to the four levels. */
export function levelFromSetting(v: string | undefined): PrivacyLevel {
  const m: Record<string, PrivacyLevel> = { 'Prayer team': 'team', Public: 'team', 'Pastors only': 'pastors', 'Pastoral only': 'pastors', Private: 'private', Anonymous: 'anonymous' };
  return (v && m[v]) || 'pastors';
}
