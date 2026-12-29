import { USER_BY_ID } from '../settings/people';
import { DemoUser } from '../settings/types';
import { canViewCare, CareCtx } from './access';
import { notesFor } from './cases';
import { Result } from './requests';
import { CareCase, CareStore, CaseAction, CaseExport, CaseNote, CaseSession, Referral } from './types';

/**
 * Rule 12: no bulk export of notes. One case at a time, by someone named on it, with a reason, approved by
 * someone else named on it, as one watermarked copy that is logged on the case.
 * SERVER: the server checks all of this again and makes the file itself; the browser never keeps a copy.
 */

/** How long an approval stays good for. */
export const EXPORT_HOURS = 24;
const REASON_MIN = 10;

const nameOf = (uid?: string) => (uid ? USER_BY_ID[uid]?.name ?? 'Someone' : 'Nobody');
const put = (store: CareStore, c: CareCase): CareStore => ({ ...store, cases: store.cases.map((x) => (x.id === c.id ? c : x)) });
const logged = (c: CareCase, by: string, action: string, at: string): CareCase => ({ ...c, history: [...(c.history ?? []), { at, by, action }] });
const replace = (c: CareCase, e: CaseExport): CareCase => ({ ...c, exports: (c.exports ?? []).map((x) => (x.id === e.id ? e : x)) });

/** Named on the case: lead, support carers or named senior pastors. Temporary access (cover, emergency) does not count. */
const namedOn = (user: DemoUser, c: CareCase) => c.leadId === user.id || c.supportIds.includes(user.id) || c.seniorIds.includes(user.id);

/** Who may approve: a senior pastor named on the case, or the lead carer, and never the person who asked. */
export const approversFor = (c: CareCase, e: Pick<CaseExport, 'by'>) => [...new Set([...c.seniorIds, c.leadId])].filter((id) => id !== e.by);

export const canAskExport = (user: DemoUser, c: CareCase, ctx: CareCtx) => namedOn(user, c) && canViewCare(user, c, ctx);
export const canApproveExport = (user: DemoUser, c: CareCase, e: CaseExport, ctx: CareCtx) => e.status === 'Waiting' && approversFor(c, e).includes(user.id) && canViewCare(user, c, ctx);

/** An approval that has not been used and is still within its time. */
export const exportReady = (e: CaseExport, now: string) =>
  e.status === 'Approved' && !!e.decidedAt && new Date(now).getTime() - new Date(e.decidedAt).getTime() < EXPORT_HOURS * 3600000;

/** What this person may see about the case's export requests: their own, and the ones waiting for them. */
export function exportsFor(user: DemoUser, c: CareCase, ctx: CareCtx) {
  if (!canViewCare(user, c, ctx)) return { mine: [], toDecide: [] };
  const all = c.exports ?? [];
  return { mine: all.filter((e) => e.by === user.id), toDecide: all.filter((e) => canApproveExport(user, c, e, ctx)) };
}

export function askExport(user: DemoUser, c: CareCase, reason: string, store: CareStore, ctx: CareCtx): Result<CaseExport> {
  if (!canAskExport(user, c, ctx)) return { ok: false, why: 'Not found.' };
  const why = reason.trim();
  if (why.length < REASON_MIN) return { ok: false, why: 'Say why a copy is needed, for example a referral or a court request.' };
  if ((c.exports ?? []).some((e) => e.by === user.id && (e.status === 'Waiting' || exportReady(e, ctx.now)))) return { ok: false, why: 'You already have a copy waiting or ready.' };
  if (!approversFor(c, { by: user.id }).length) return { ok: false, why: 'Nobody else on this case can approve it. Name a senior pastor on the case first.' };
  const e: CaseExport = { id: `exp-${ctx.now.replace(/\D/g, '').slice(0, 14)}-${(c.exports ?? []).length + 1}`, by: user.id, reason: why, at: ctx.now, status: 'Waiting' };
  const next = logged({ ...c, exports: [...(c.exports ?? []), e] }, user.id, `Asked to export one copy: ${why}`, ctx.now);
  return { ok: true, store: put(store, next), value: e };
}

export function decideExport(user: DemoUser, c: CareCase, exportId: string, approve: boolean, store: CareStore, ctx: CareCtx): Result<CaseExport> {
  const e = (c.exports ?? []).find((x) => x.id === exportId);
  if (!e || !canApproveExport(user, c, e, ctx)) return { ok: false, why: 'Not found.' };
  const done: CaseExport = { ...e, status: approve ? 'Approved' : 'Refused', decidedBy: user.id, decidedAt: ctx.now };
  const next = logged(replace(c, done), user.id, `${approve ? 'Approved' : 'Refused'} export for ${nameOf(e.by)}`, ctx.now);
  return { ok: true, store: put(store, next), value: done };
}

/** The copy itself. Built when it is printed and never saved; only the log line stays. */
export interface CaseExportDoc {
  ref: string;
  personName: string;
  type: string;
  status: string;
  lead: string;
  watermark: string;
  notes: CaseNote[];
  /** Marriage and family keeps each person's notes apart, so they are never exported together. */
  notesLeftOut: boolean;
  sessions: CaseSession[];
  actions: CaseAction[];
  referrals: Referral[];
}

export function exportCase(user: DemoUser, c: CareCase, exportId: string, store: CareStore, ctx: CareCtx): Result<CaseExportDoc> {
  const e = (c.exports ?? []).find((x) => x.id === exportId);
  if (!e || e.by !== user.id || !canAskExport(user, c, ctx)) return { ok: false, why: 'Not found.' };
  if (!exportReady(e, ctx.now)) return { ok: false, why: e.status === 'Used' ? 'This copy was already made. Ask again for another.' : 'This export is not approved, or the approval has run out.' };
  const day = ctx.now.slice(0, 10);
  const doc: CaseExportDoc = {
    ref: c.ref,
    personName: c.personName,
    type: c.type,
    status: c.status,
    lead: nameOf(c.leadId),
    watermark: `Confidential · ${c.ref} · copy for ${nameOf(user.id)} · ${day} · approved by ${nameOf(e.decidedBy)}`,
    notes: notesFor(user, c, store, ctx),
    notesLeftOut: c.type === 'Marriage and family',
    sessions: store.sessions.filter((s) => s.caseId === c.id),
    actions: store.actions.filter((a) => a.caseId === c.id),
    referrals: store.referrals.filter((r) => r.caseId === c.id),
  };
  const used: CaseExport = { ...e, status: 'Used', usedAt: ctx.now };
  const next = logged(replace(c, used), user.id, `Exported one copy (approved by ${nameOf(e.decidedBy)}): ${e.reason}`, ctx.now);
  return { ok: true, store: put(store, next), value: doc };
}
