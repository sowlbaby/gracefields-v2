import { USER_BY_ID } from '../settings/people';
import { DemoUser } from '../settings/types';
import { canViewCare, CareCtx, isResidentPastor, visibleCare } from './access';
import { canFlag } from './flag';
import { homeBranch, Result } from './requests';
import { AccessGrant, CareCase, CareStore, CaseAction, CaseDetails, CaseNote, CaseSession, CaseType, NoteType, PrivacyLevel, Referral } from './types';

/**
 * PC10 and PC11: the case workspace and the forms by type. Notes only for the carers and senior pastors
 * named on the case (rule 3). SERVER: every function here is checked again by canViewCare on the server.
 */

export const NEW_CASE_TYPES: CaseType[] = ['Counselling', 'Hospital visit', 'Bereavement', 'Marriage and family'];
export const NOTE_TYPES: NoteType[] = ['Fact', 'What the person said', "Carer's view", 'Action agreed'];
export const NOTE_TIPS = ['Write facts.', 'Keep it short.', 'Avoid guesses and labels.', 'Remember the person may ask to see it.'];
export const NOTE_LOCK_HOURS = 24;

const id = (p: string, now: string, n: number) => `${p}-${now.replace(/\D/g, '').slice(0, 14)}-${n}`;
const addDays = (day: string, n: number) => new Date(new Date(day.slice(0, 10) + 'T12:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);
const addMonths = (day: string, n: number) => {
  const d = new Date(day.slice(0, 10) + 'T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};

export const isLead = (user: DemoUser, c: CareCase) => c.leadId === user.id;
/** Anyone on the case may write: the lead, support carers, named seniors and people invited or covering. */
export const canWorkCase = (user: DemoUser, c: CareCase, ctx: CareCtx) => c.status !== 'Closed' && canViewCare(user, c, ctx);

const put = (store: CareStore, c: CareCase): CareStore => ({ ...store, cases: store.cases.map((x) => (x.id === c.id ? c : x)) });
const logged = (c: CareCase, by: string, action: string, at: string): CareCase => ({ ...c, history: [...(c.history ?? []), { at, by, action }] });
const nameOf = (uid: string) => USER_BY_ID[uid]?.name ?? 'Someone';

/** Bereavement reminders at 1 week, 1 month, 3 months and 1 year. */
export function bereavementReminders(from: string) {
  return [
    { label: '1 week', date: addDays(from, 7) },
    { label: '1 month', date: addMonths(from, 1) },
    { label: '3 months', date: addMonths(from, 3) },
    { label: '1 year', date: addMonths(from, 12) },
  ];
}

export interface NewCase {
  personName: string;
  personId?: string;
  type: CaseType;
  privacy: Exclude<PrivacyLevel, 'team' | 'anonymous'>;
  urgent: boolean;
  nextStep: string;
  nextDate?: string;
  details: CaseDetails;
  people?: string[];
  consentFrom?: string[];
}

/** What each form needs before it can be saved. */
export function missing(input: NewCase): string | null {
  if (!input.personName.trim()) return 'Who is this case for?';
  const d = input.details;
  if (input.type === 'Counselling' && !(d.consentToNotes && d.limitsExplained)) return 'Counselling needs consent to keep notes and the limits of confidentiality explained.';
  if (input.type === 'Hospital visit' && !d.hospital?.trim()) return 'Which hospital?';
  if (input.type === 'Bereavement' && !d.deceasedName?.trim()) return 'Who died?';
  if (input.type === 'Marriage and family') {
    const people = (input.people ?? []).filter((p) => p.trim());
    if (people.length < 2) return 'Name the people involved.';
    if (!people.every((p) => input.consentFrom?.includes(p))) return 'Each person must give consent.';
  }
  return null;
}

export function newCase(user: DemoUser, input: NewCase, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!canFlag(user)) return { ok: false, why: 'Only pastors and ministers open cases.' };
  const why = missing(input);
  if (why) return { ok: false, why };
  const n = Math.max(200, ...store.cases.map((c) => Number(c.ref.replace(/\D/g, '')) || 0)) + 1;
  const people = input.type === 'Marriage and family' ? input.people!.filter((p) => p.trim()) : undefined;
  const c: CareCase = {
    kind: 'case',
    id: id('cc', ctx.now, store.cases.length + 1),
    ref: `CC-${String(n).padStart(4, '0')}`,
    branchId: homeBranch(user),
    personName: input.personName.trim(),
    personId: input.personId,
    type: input.type,
    privacy: input.privacy,
    leadId: user.id,
    supportIds: [],
    seniorIds: [],
    urgent: input.urgent,
    status: 'Active',
    nextStep: input.nextStep.trim() || 'Make first contact',
    nextDate: input.nextDate || ctx.now.slice(0, 10),
    createdAt: ctx.now,
    details: input.type === 'Hospital visit' ? { ...input.details } : input.details,
    people,
    consentFrom: people ? input.consentFrom : undefined,
    reminders: input.type === 'Bereavement' ? bereavementReminders(input.details.dateOfDeath || ctx.now) : undefined,
    history: [{ at: ctx.now, by: user.id, action: 'Case opened' }],
  };
  return { ok: true, store: { ...store, cases: [c, ...store.cases] }, value: c };
}

/** Cases this person works on, and the Resident Pastor's overview (no notes, never private cases). */
export function casesFor(user: DemoUser, store: CareStore, ctx: CareCtx) {
  const mine = visibleCare(user, store.cases, ctx);
  const overview = isResidentPastor(user) ? visibleCare(user, store.cases, ctx, 'list').filter((c) => !mine.includes(c)) : [];
  return { mine, overview };
}

/* ---------- notes ---------- */

/** Notes for a case, only for people who can open it. Marriage and family: one person's notes at a time. */
export function notesFor(user: DemoUser, c: CareCase, store: CareStore, ctx: CareCtx, aboutPerson?: string): CaseNote[] {
  if (!canViewCare(user, c, ctx)) return [];
  const all = store.notes.filter((n) => n.caseId === c.id);
  if (c.type === 'Marriage and family') return aboutPerson ? all.filter((n) => n.aboutPerson === aboutPerson) : [];
  return all;
}

export const noteLocked = (n: CaseNote, now: string) => new Date(now).getTime() - new Date(n.at).getTime() > NOTE_LOCK_HOURS * 3600000;

export function addNote(user: DemoUser, c: CareCase, input: { type: NoteType; text: string; aboutPerson?: string; correctionOf?: string }, store: CareStore, ctx: CareCtx): Result<CaseNote> {
  if (!canWorkCase(user, c, ctx)) return { ok: false, why: 'Not found.' };
  if (!input.text.trim()) return { ok: false, why: 'Write the note.' };
  if (c.type === 'Marriage and family' && !(input.aboutPerson && c.people?.includes(input.aboutPerson))) return { ok: false, why: 'Choose whose notes these are.' };
  const n: CaseNote = { id: id('cn', ctx.now, store.notes.length + 1), caseId: c.id, at: ctx.now, authorId: user.id, type: input.type, text: input.text.trim(), aboutPerson: input.aboutPerson, correctionOf: input.correctionOf };
  return { ok: true, store: put({ ...store, notes: [...store.notes, n] }, logged(c, user.id, input.correctionOf ? 'Note corrected' : 'Note added', ctx.now)), value: n };
}

/** Within 24 hours the author may change a note; after that, add a correction instead. */
export function editNote(user: DemoUser, c: CareCase, noteId: string, text: string, store: CareStore, ctx: CareCtx): Result<CaseNote> {
  const n = store.notes.find((x) => x.id === noteId && x.caseId === c.id);
  if (!n || !canWorkCase(user, c, ctx) || n.authorId !== user.id) return { ok: false, why: 'Not found.' };
  if (noteLocked(n, ctx.now)) return { ok: false, why: 'This note is locked. Add a correction instead.' };
  const next = { ...n, text: text.trim() };
  return { ok: true, store: { ...store, notes: store.notes.map((x) => (x.id === noteId ? next : x)) }, value: next };
}

/* ---------- sessions, actions, referrals ---------- */

export function addSession(user: DemoUser, c: CareCase, input: Omit<CaseSession, 'id' | 'caseId' | 'by'>, store: CareStore, ctx: CareCtx): Result<CaseSession> {
  if (!canWorkCase(user, c, ctx)) return { ok: false, why: 'Not found.' };
  if (!input.date) return { ok: false, why: 'Give the session date.' };
  if (c.jointStopped && (c.people ?? []).filter((p) => input.present.includes(p)).length > 1)
    return { ok: false, why: 'Joint sessions are stopped on this case. Meet each person on their own.' };
  const s: CaseSession = { ...input, id: id('ss', ctx.now, store.sessions.length + 1), caseId: c.id, by: user.id };
  const next = logged({ ...c, nextDate: input.nextDate || c.nextDate, nextStep: input.nextDate ? 'Next session' : c.nextStep }, user.id, 'Session recorded', ctx.now);
  return { ok: true, store: put({ ...store, sessions: [...store.sessions, s] }, next), value: s };
}

export function addAction(user: DemoUser, c: CareCase, input: { text: string; ownerId: string; due?: string }, store: CareStore, ctx: CareCtx): Result<CaseAction> {
  if (!canWorkCase(user, c, ctx)) return { ok: false, why: 'Not found.' };
  if (!input.text.trim()) return { ok: false, why: 'Write the action.' };
  const a: CaseAction = { id: id('ac', ctx.now, store.actions.length + 1), caseId: c.id, text: input.text.trim(), ownerId: input.ownerId, due: input.due || undefined, done: false };
  return { ok: true, store: put({ ...store, actions: [...store.actions, a] }, logged(c, user.id, 'Action added', ctx.now)), value: a };
}

export function toggleAction(user: DemoUser, c: CareCase, actionId: string, store: CareStore, ctx: CareCtx): Result<CaseAction> {
  const a = store.actions.find((x) => x.id === actionId && x.caseId === c.id);
  if (!a || !canWorkCase(user, c, ctx)) return { ok: false, why: 'Not found.' };
  const next = { ...a, done: !a.done };
  return { ok: true, store: { ...store, actions: store.actions.map((x) => (x.id === actionId ? next : x)) }, value: next };
}

export function addReferral(user: DemoUser, c: CareCase, input: { to: string; reason: string; date: string; consent: boolean }, store: CareStore, ctx: CareCtx): Result<Referral> {
  if (!canWorkCase(user, c, ctx)) return { ok: false, why: 'Not found.' };
  if (!input.to.trim()) return { ok: false, why: 'Who is the referral to?' };
  if (!input.consent) return { ok: false, why: 'The person must agree to the referral.' };
  const r: Referral = { id: id('rf', ctx.now, store.referrals.length + 1), caseId: c.id, to: input.to.trim(), reason: input.reason.trim(), date: input.date || ctx.now.slice(0, 10), consent: true, status: 'Made' };
  return { ok: true, store: put({ ...store, referrals: [...store.referrals, r] }, logged(c, user.id, `Referred to ${r.to}`, ctx.now)), value: r };
}

/* ---------- people with access ---------- */

export interface AccessRow {
  userId: string;
  why: string;
  until?: string;
  removable: boolean;
  grantId?: string;
}

/** Names, why and until when. The lead can remove anyone but themselves. */
export function peopleWithAccess(user: DemoUser, c: CareCase, store: CareStore, ctx: CareCtx): AccessRow[] {
  if (!canViewCare(user, c, ctx)) return [];
  const lead = isLead(user, c) && c.status !== 'Closed';
  const rows: AccessRow[] = [{ userId: c.leadId, why: 'Lead carer', removable: false }];
  c.supportIds.forEach((u) => rows.push({ userId: u, why: 'Support carer', removable: lead }));
  c.seniorIds.forEach((u) => rows.push({ userId: u, why: 'Senior pastor named on this case', removable: lead }));
  store.grants.filter((g) => g.recordId === c.id && g.from <= ctx.now && g.until > ctx.now).forEach((g) => rows.push({ userId: g.userId, why: g.why, until: g.until, removable: lead && g.kind !== 'emergency', grantId: g.id }));
  return rows;
}

/** Removing a carer ends access at once: every open screen re-checks and closes. */
export function removeAccess(user: DemoUser, c: CareCase, row: AccessRow, store: CareStore, ctx: CareCtx): Result<null> {
  if (!isLead(user, c) || !row.removable) return { ok: false, why: 'Only the lead carer can remove people.' };
  const grants = store.grants.map((g) => (g.recordId === c.id && g.userId === row.userId && g.until > ctx.now ? { ...g, until: ctx.now } : g));
  const next = logged({ ...c, supportIds: c.supportIds.filter((x) => x !== row.userId), seniorIds: c.seniorIds.filter((x) => x !== row.userId) }, user.id, `Access ended for ${nameOf(row.userId)}`, ctx.now);
  return { ok: true, store: put({ ...store, grants }, next), value: null };
}

/** The lead invites another carer with a reason and an end date. */
export function inviteCarer(user: DemoUser, c: CareCase, input: { userId: string; why: string; until: string }, store: CareStore, ctx: CareCtx): Result<AccessGrant> {
  if (!isLead(user, c) || c.status === 'Closed') return { ok: false, why: 'Only the lead carer can invite.' };
  if (!input.why.trim()) return { ok: false, why: 'Say why they need access.' };
  if (!input.until || input.until <= ctx.now.slice(0, 10)) return { ok: false, why: 'Choose an end date after today.' };
  if (!USER_BY_ID[input.userId] || input.userId === user.id) return { ok: false, why: 'Choose a carer.' };
  const g: AccessGrant = { id: id('gr', ctx.now, store.grants.length + 1), recordId: c.id, userId: input.userId, kind: 'invite', why: input.why.trim(), from: ctx.now, until: `${input.until}T23:59:59.000Z`, by: user.id };
  return { ok: true, store: put({ ...store, grants: [...store.grants, g] }, logged(c, user.id, `${nameOf(input.userId)} invited until ${input.until}`, ctx.now)), value: g };
}

/* ---------- handover ---------- */

export function startHandover(user: DemoUser, c: CareCase, input: { toId: string; summary: string }, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!isLead(user, c) || c.status === 'Closed') return { ok: false, why: 'Only the lead carer can hand over.' };
  if (!USER_BY_ID[input.toId] || input.toId === user.id) return { ok: false, why: 'Choose the new carer.' };
  if (!input.summary.trim()) return { ok: false, why: 'Write a short summary for the new carer.' };
  // The new carer can open the case to read the summary and accept.
  const g: AccessGrant = { id: id('gr', ctx.now, store.grants.length + 1), recordId: c.id, userId: input.toId, kind: 'invite', why: 'Handover: waiting to accept', from: ctx.now, until: addDays(ctx.now, 14) + 'T23:59:59.000Z', by: user.id };
  const next = logged({ ...c, handover: { toId: input.toId, summary: input.summary.trim(), at: ctx.now, by: user.id } }, user.id, `Handover offered to ${nameOf(input.toId)}`, ctx.now);
  return { ok: true, store: put({ ...store, grants: [...store.grants, g] }, next), value: next };
}

/** The new carer accepts: they lead, and the old carer's access ends. */
export function acceptHandover(user: DemoUser, c: CareCase, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!c.handover || c.handover.toId !== user.id) return { ok: false, why: 'Not found.' };
  const old = c.leadId;
  const grants = store.grants.map((g) => (g.recordId === c.id && (g.userId === user.id || g.userId === old) && g.until > ctx.now ? { ...g, until: ctx.now } : g));
  const next = logged({ ...c, leadId: user.id, previousLeadId: old, supportIds: c.supportIds.filter((x) => x !== user.id && x !== old), seniorIds: c.seniorIds.filter((x) => x !== old), handover: undefined, status: 'Active' }, user.id, `Handover accepted. ${nameOf(old)}'s access ended`, ctx.now);
  return { ok: true, store: put({ ...store, grants }, next), value: next };
}

export function cancelHandover(user: DemoUser, c: CareCase, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!isLead(user, c) || !c.handover) return { ok: false, why: 'Not found.' };
  const to = c.handover.toId;
  const grants = store.grants.map((g) => (g.recordId === c.id && g.userId === to && g.why.startsWith('Handover') && g.until > ctx.now ? { ...g, until: ctx.now } : g));
  const next = logged({ ...c, handover: undefined }, user.id, 'Handover cancelled', ctx.now);
  return { ok: true, store: put({ ...store, grants }, next), value: next };
}

/* ---------- status, next step, type actions ---------- */

export function setNextStep(user: DemoUser, c: CareCase, step: string, date: string | undefined, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!canWorkCase(user, c, ctx)) return { ok: false, why: 'Not found.' };
  if (!step.trim()) return { ok: false, why: 'Write the next step.' };
  const next = logged({ ...c, nextStep: step.trim(), nextDate: date || undefined }, user.id, 'Next step set', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

export function closeCase(user: DemoUser, c: CareCase, reason: string, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!isLead(user, c) || c.status === 'Closed') return { ok: false, why: 'Only the lead carer can close the case.' };
  if (!reason.trim()) return { ok: false, why: 'Give a reason for closing.' };
  const next = logged({ ...c, status: 'Closed', closedReason: reason.trim() }, user.id, `Closed: ${reason.trim()}`, ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

export function reopenCase(user: DemoUser, c: CareCase, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!isLead(user, c) || c.status !== 'Closed') return { ok: false, why: 'Not found.' };
  const next = logged({ ...c, status: 'Active', closedReason: undefined }, user.id, 'Reopened', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

/** Marriage and family: fear or violence stops joint sessions; the carer is sent to Safeguarding. */
export function stopJointSessions(user: DemoUser, c: CareCase, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!canWorkCase(user, c, ctx) || c.type !== 'Marriage and family') return { ok: false, why: 'Not found.' };
  const next = logged({ ...c, jointStopped: true }, user.id, 'Joint sessions stopped', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

export function markReminder(user: DemoUser, c: CareCase, label: string, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!canWorkCase(user, c, ctx) || !c.reminders) return { ok: false, why: 'Not found.' };
  const next = logged({ ...c, reminders: c.reminders.map((r) => (r.label === label ? { ...r, done: !r.done } : r)) }, user.id, `${label} reminder ${c.reminders.find((r) => r.label === label)?.done ? 'reopened' : 'done'}`, ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

export function updateDetails(user: DemoUser, c: CareCase, patch: CaseDetails, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!canWorkCase(user, c, ctx)) return { ok: false, why: 'Not found.' };
  const next = logged({ ...c, details: { ...c.details, ...patch } }, user.id, 'Details updated', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

/** Bereavement: pause birthday and celebration messages for the family until a date the carer chooses. */
export function pauseCelebrations(user: DemoUser, c: CareCase, names: string[], until: string, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!canWorkCase(user, c, ctx) || c.type !== 'Bereavement') return { ok: false, why: 'Not found.' };
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (!clean.length || !until) return { ok: false, why: 'Name the family members and choose an end date.' };
  const next = logged({ ...c, messagePause: { names: clean, until } }, user.id, `Celebration messages paused until ${until}`, ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

/** Names whose birthday and celebration messages are paused today. Communication reads this; the reason never leaves care. */
export function celebrationPauses(store: CareStore, day: string): Set<string> {
  const out = new Set<string>();
  store.cases.forEach((c) => c.messagePause && c.status !== 'Closed' && c.messagePause.until >= day && c.messagePause.names.forEach((n) => out.add(n.toLowerCase())));
  return out;
}

/** Record that the member record was updated, after the carer confirmed with the family. */
export function memberRecordUpdated(user: DemoUser, c: CareCase, personId: string, store: CareStore, ctx: CareCtx): Result<CareCase> {
  if (!canWorkCase(user, c, ctx) || c.type !== 'Bereavement') return { ok: false, why: 'Not found.' };
  const next = logged({ ...c, details: { ...c.details, deceasedPersonId: personId, memberRecordUpdated: true } }, user.id, 'Member record updated after confirming with the family', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}
