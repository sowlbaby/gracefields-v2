import { USER_BY_ID } from '../settings/people';
import { DemoUser } from '../settings/types';
import { canViewCare, CareCtx, isSafeguarding } from './access';
import { homeBranch, Result } from './requests';
import { CareAlert, CareStore, SafeguardingRecord } from './types';

/**
 * PC14: safeguarding. Kept apart from every other care record (SERVER: its own table and access rule).
 * Goes to the lead at once. People named in it are blocked and never alerted. Nothing is scored automatically.
 */

export const PRIVATE_UNLESS_RISK = 'I will keep this private unless someone is at risk of harm.';

export interface Concern {
  account: string;
  happenedAt: string;
  whoAtRisk: string;
  immediateDanger: boolean;
  doneSoFar: string;
  /** Church workers the concern is about. They are blocked from it. */
  namedUserIds: string[];
  /** Chosen by the reporter only when the lead is named. */
  recipientId?: string;
}

/** Who would normally receive it, and whether the reporter must choose someone else. */
export function defaultRecipient(ctx: CareCtx, named: string[]): { id?: string; mustChoose: boolean } {
  const lead = ctx.config.safeguardingLeadId;
  if (!named.includes(lead)) return { id: lead, mustChoose: false };
  return { id: undefined, mustChoose: true };
}

/** People the reporter may send it to instead: the deputy and senior pastors, never anyone named or the reporter. */
export function recipientOptions(user: DemoUser, ctx: CareCtx, named: string[], users: DemoUser[]): DemoUser[] {
  const ids = [ctx.config.safeguardingDeputyId, ...ctx.config.emergencyPastorIds, ctx.config.safeguardingLeadId];
  return Array.from(new Set(ids))
    .filter((id) => id !== user.id && !named.includes(id))
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is DemoUser => !!u && u.status === 'Active');
}

function nextRef(store: CareStore) {
  const n = Math.max(300, ...store.safeguarding.map((s) => Number(s.ref.replace(/\D/g, '')) || 0)) + 1;
  return `SG-${String(n).padStart(4, '0')}`;
}

/** Report a concern. Alerts go to the recipient (and the lead or deputy if not named), never to anyone named. */
export function reportConcern(user: DemoUser, c: Concern, store: CareStore, ctx: CareCtx): Result<SafeguardingRecord> {
  if (!c.account.trim()) return { ok: false, why: 'Write what was seen or said.' };
  if (!c.whoAtRisk.trim()) return { ok: false, why: 'Say who may be at risk.' };
  const named = c.namedUserIds.filter((id) => id !== user.id);
  const def = defaultRecipient(ctx, named);
  const recipientId = def.mustChoose ? c.recipientId : (c.recipientId ?? def.id);
  if (!recipientId) return { ok: false, why: 'The concern names the safeguarding lead. Choose who should receive it.' };
  if (named.includes(recipientId) || recipientId === user.id) return { ok: false, why: 'Choose someone who is not named in the concern.' };
  const rec: SafeguardingRecord = {
    kind: 'safeguarding',
    id: `sg-${ctx.now.replace(/\D/g, '').slice(0, 14)}-${store.safeguarding.length + 1}`,
    ref: nextRef(store),
    branchId: homeBranch(user),
    reportedBy: user.id,
    recipientId,
    namedUserIds: named,
    status: 'Open',
    createdAt: ctx.now,
    account: c.account.trim(),
    happenedAt: c.happenedAt || undefined,
    whoAtRisk: c.whoAtRisk.trim(),
    immediateDanger: c.immediateDanger,
    doneSoFar: c.doneSoFar.trim() || undefined,
    decisions: [],
    reports: [],
  };
  const to = Array.from(new Set([recipientId, ctx.config.safeguardingLeadId, ctx.config.safeguardingDeputyId])).filter((id) => !named.includes(id) && id !== user.id && USER_BY_ID[id]);
  const alerts: CareAlert[] = to.map((userId, i) => ({ id: `al-${rec.id}-${i}`, userId, at: ctx.now, path: `/care/safeguarding/concern/${rec.ref}` }));
  return { ok: true, store: { ...store, safeguarding: [rec, ...store.safeguarding], alerts: [...alerts, ...store.alerts] }, value: rec };
}

/** The lead, deputy or recipient: anyone who can open it may record. */
const canRecord = (user: DemoUser, r: SafeguardingRecord, ctx: CareCtx) => canViewCare(user, r, ctx) && r.status === 'Open';
const put = (store: CareStore, r: SafeguardingRecord): CareStore => ({ ...store, safeguarding: store.safeguarding.map((x) => (x.id === r.id ? r : x)) });

export function recordDecision(user: DemoUser, r: SafeguardingRecord, text: string, store: CareStore, ctx: CareCtx): Result<SafeguardingRecord> {
  if (!canRecord(user, r, ctx)) return { ok: false, why: 'Not found.' };
  if (!text.trim()) return { ok: false, why: 'Write the decision.' };
  const next = { ...r, decisions: [...r.decisions, { at: ctx.now, by: user.id, text: text.trim() }] };
  return { ok: true, store: put(store, next), value: next };
}

export function recordReport(user: DemoUser, r: SafeguardingRecord, input: { agency: string; reference: string; date: string }, store: CareStore, ctx: CareCtx): Result<SafeguardingRecord> {
  if (!canRecord(user, r, ctx)) return { ok: false, why: 'Not found.' };
  if (!input.agency.trim() || !input.date) return { ok: false, why: 'Give the agency and the date.' };
  const next = { ...r, reports: [...r.reports, { at: ctx.now, by: user.id, agency: input.agency.trim(), reference: input.reference.trim(), date: input.date }] };
  return { ok: true, store: put(store, next), value: next };
}

export function closeConcern(user: DemoUser, r: SafeguardingRecord, reason: string, store: CareStore, ctx: CareCtx): Result<SafeguardingRecord> {
  if (!canRecord(user, r, ctx)) return { ok: false, why: 'Not found.' };
  if (!reason.trim()) return { ok: false, why: 'Give a reason for closing.' };
  const next: SafeguardingRecord = { ...r, status: 'Closed', closedAt: ctx.now, decisions: [...r.decisions, { at: ctx.now, by: user.id, text: `Closed: ${reason.trim()}` }] };
  return { ok: true, store: put(store, next), value: next };
}

/** The Safeguarding tab: the lead and deputy, plus anyone chosen to receive a concern (unless they are named). */
export const seesSafeguarding = (user: DemoUser, store: CareStore, ctx: CareCtx) => isSafeguarding(user, ctx) || store.safeguarding.some((r) => r.recipientId === user.id && canViewCare(user, r, ctx));

/** Emergency contacts from Settings, written "Name | number". */
export function parseContacts(lines: string[]): { name: string; phone: string }[] {
  return lines
    .map((l) => l.split('|').map((x) => x.trim()))
    .filter(([n, p]) => n && p)
    .map(([name, phone]) => ({ name, phone }));
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Neutral alerts for the bell. Never the need, the category or a name. */
export const alertsFor = (user: DemoUser, store: CareStore) => store.alerts.filter((a) => a.userId === user.id);
