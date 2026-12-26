import { USER_BY_ID } from '../settings/people';
import { BranchId, DemoUser } from '../settings/types';
import { canViewCare, CareCtx, isResidentPastor, visibleCare } from './access';
import { homeBranch, Result } from './requests';
import { CareStore, WelfareNeed, WelfareRequest, WelfareStatus } from './types';
import { isLive } from '../settings/access';

/**
 * PC13: welfare. Request > Review > Approve > Pay or give > Confirm received > Follow up.
 * Finance receives only the reference, amount, payee, method and ledger (check 4).
 */

export const WELFARE_NEEDS: WelfareNeed[] = ['Food', 'Medical', 'School', 'Rent', 'Funeral', 'Transport', 'Other'];
export const WELFARE_STEPS: WelfareStatus[] = ['Review', 'Approved', 'Paid', 'Received', 'Follow up', 'Closed'];
export const STEP_LABEL: Partial<Record<WelfareStatus, string>> = { Review: 'Review', Approved: 'Approve', Paid: 'Pay or give', Received: 'Confirm received', 'Follow up': 'Follow up', Closed: 'Closed' };
export const CONFIDENTIAL_PAYEE = 'Confidential payee';

const holds = (u: DemoUser, role: string) => u.assignments.some((a) => isLive(a) && a.roleId === role);
const put = (store: CareStore, w: WelfareRequest): CareStore => ({ ...store, welfare: store.welfare.map((x) => (x.id === w.id ? w : x)) });
const logged = (w: WelfareRequest, by: string, action: string, at: string): WelfareRequest => ({ ...w, history: [...(w.history ?? []), { at, by, action }] });

/** Carers may ask for help: pastors, ministers and deacons. */
export const canRequestWelfare = (user: DemoUser) => ['resident-pastor', 'associate-pastor', 'minister', 'deacon', 'general-overseer'].some((r) => holds(user, r));

export interface NewWelfare {
  caseId?: string;
  recipientName: string;
  recipientPersonId?: string;
  relativePersonIds: string[];
  need: WelfareNeed;
  /** Pesewas; 0 when it is items. */
  amount: number;
  items?: string;
  reason: string;
  urgency: 'Today' | 'This week' | 'This month';
  documents: string[];
  pastSupport?: string;
  consent: boolean;
  payee: string;
  method: 'Cash' | 'MoMo' | 'Bank transfer' | 'Items';
  confidentialPayee: boolean;
}

/** Past support for the same person, so the reviewer sees it. */
export const pastSupportFor = (store: CareStore, name: string) => store.welfare.filter((w) => w.recipientName?.toLowerCase() === name.trim().toLowerCase() && w.status !== 'Declined');

export function requestWelfare(user: DemoUser, input: NewWelfare, store: CareStore, ctx: CareCtx, branchLimit: number): Result<WelfareRequest> {
  if (!canRequestWelfare(user)) return { ok: false, why: 'Only carers can request welfare.' };
  if (!input.recipientName.trim()) return { ok: false, why: 'Who is the help for?' };
  if (input.method === 'Items' ? !input.items?.trim() : input.amount <= 0) return { ok: false, why: input.method === 'Items' ? 'List the items.' : 'Enter the amount.' };
  if (!input.reason.trim()) return { ok: false, why: 'Give the reason.' };
  if (!input.consent) return { ok: false, why: 'The person must agree to this request.' };
  if (input.method !== 'Items' && !input.payee.trim()) return { ok: false, why: 'Who should be paid?' };
  const branchId = homeBranch(user);
  const level = input.amount > branchLimit ? 'hq' : 'branch';
  const n = Math.max(40, ...store.welfare.map((w) => Number(w.ref.split('-').pop()) || 0)) + 1;
  const w: WelfareRequest = {
    kind: 'welfare',
    id: `wf-${ctx.now.replace(/\D/g, '').slice(0, 14)}`,
    ref: `WEL-${ctx.now.slice(0, 4)}-${String(n).padStart(3, '0')}`,
    branchId,
    caseId: input.caseId,
    need: input.need,
    amount: input.method === 'Items' ? 0 : input.amount,
    level,
    requestedBy: user.id,
    recipientName: input.recipientName.trim(),
    recipientPersonId: input.recipientPersonId,
    relativePersonIds: input.relativePersonIds,
    status: 'Review',
    createdAt: ctx.now,
    items: input.items?.trim() || undefined,
    reason: input.reason.trim(),
    urgency: input.urgency,
    documents: input.documents,
    pastSupport: input.pastSupport?.trim() || undefined,
    consent: true,
    payee: input.method === 'Items' ? undefined : input.payee.trim(),
    method: input.method,
    confidentialPayee: input.confidentialPayee,
    history: [{ at: ctx.now, by: user.id, action: level === 'hq' ? 'Requested. Above the branch limit, so it goes to HQ.' : 'Requested' }],
  };
  return { ok: true, store: { ...store, welfare: [w, ...store.welfare] }, value: w };
}

/** The approver for this request: the branch's Resident Pastor, or the General Overseer above the branch limit. */
export function isApprover(user: DemoUser, w: WelfareRequest) {
  return w.level === 'hq' ? holds(user, 'general-overseer') : isResidentPastor(user, w.branchId);
}

/** The requester, the person helped and close relatives may never approve (check 5). */
export function conflict(user: DemoUser, w: WelfareRequest): string | null {
  if (w.requestedBy === user.id) return 'You asked for this help, so someone else must approve it.';
  if (user.personId && (w.recipientPersonId === user.personId || w.relativePersonIds.includes(user.personId))) return 'This help is for you or a close relative, so someone else must approve it.';
  return null;
}

export const canApprove = (user: DemoUser, w: WelfareRequest) => w.status === 'Review' && isApprover(user, w) && !conflict(user, w);

export function approve(user: DemoUser, w: WelfareRequest, store: CareStore, ctx: CareCtx): Result<WelfareRequest> {
  if (!canApprove(user, w)) return { ok: false, why: conflict(user, w) ?? 'You cannot approve this.' };
  const next = logged({ ...w, status: w.method === 'Items' ? 'Approved' : 'Approved', approvedBy: user.id, approvedAt: ctx.now }, user.id, 'Approved', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

export function decline(user: DemoUser, w: WelfareRequest, reason: string, store: CareStore, ctx: CareCtx): Result<WelfareRequest> {
  if (!canApprove(user, w)) return { ok: false, why: conflict(user, w) ?? 'You cannot decline this.' };
  if (!reason.trim()) return { ok: false, why: 'Give a reason.' };
  const next = logged({ ...w, status: 'Declined', declinedReason: reason.trim() }, user.id, 'Declined', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

/** The branch approver cannot approve (a conflict): send it to HQ instead. */
export function sendToHq(user: DemoUser, w: WelfareRequest, store: CareStore, ctx: CareCtx): Result<WelfareRequest> {
  if (w.status !== 'Review' || w.level === 'hq' || !canViewCare(user, w, ctx, 'read', store)) return { ok: false, why: 'Not found.' };
  const next = logged({ ...w, level: 'hq' }, user.id, 'Sent to HQ to approve', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

/** Only the approver may release a confidential payee, and only so it can be paid. */
export function releasePayee(user: DemoUser, w: WelfareRequest, store: CareStore, ctx: CareCtx): Result<WelfareRequest> {
  if (w.status !== 'Approved' || !w.confidentialPayee || w.approvedBy !== user.id) return { ok: false, why: 'Only the approver can release the payee.' };
  const next = logged({ ...w, payeeReleased: true }, user.id, 'Payee released for payment', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

/** What Finance receives. Nothing else: no reason, no case, no need, no name of the person helped. */
export interface FinanceWelfare {
  ref: string;
  amount: number;
  payee: string;
  method: string;
  ledgerId: BranchId | 'hq';
  /** False while a confidential payee waits to be released. */
  payable: boolean;
}

export function financeQueue(store: CareStore): FinanceWelfare[] {
  return store.welfare
    .filter((w) => w.status === 'Approved' && w.method !== 'Items')
    .map((w) => ({ ref: w.ref, amount: w.amount, payee: w.confidentialPayee && !w.payeeReleased ? CONFIDENTIAL_PAYEE : (w.payee ?? ''), method: w.method ?? 'Cash', ledgerId: w.level === 'hq' ? 'hq' : w.branchId, payable: !w.confidentialPayee || !!w.payeeReleased }));
}

/** The name written in the ledger: a confidential payee stays "Confidential payee" there, even once released for payment. */
export const ledgerPayee = (store: CareStore, ref: string) => {
  const w = store.welfare.find((x) => x.ref === ref);
  return w?.confidentialPayee ? CONFIDENTIAL_PAYEE : (w?.payee ?? '');
};

/** Finance recorded the Welfare expense. */
export function markPaid(ref: string, entryId: string, store: CareStore, now: string): CareStore {
  const w = store.welfare.find((x) => x.ref === ref);
  if (!w || w.status !== 'Approved') return store;
  return put(store, logged({ ...w, status: 'Paid', paidAt: now, financeEntryId: entryId }, 'finance', 'Paid by Finance', now));
}

/** Items are given by the carers, not paid by Finance. */
export function markGiven(user: DemoUser, w: WelfareRequest, store: CareStore, ctx: CareCtx): Result<WelfareRequest> {
  if (w.status !== 'Approved' || w.method !== 'Items' || !canViewCare(user, w, ctx, 'read', store)) return { ok: false, why: 'Not found.' };
  const next = logged({ ...w, status: 'Paid', paidAt: ctx.now }, user.id, 'Items given', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

export function confirmReceived(user: DemoUser, w: WelfareRequest, store: CareStore, ctx: CareCtx): Result<WelfareRequest> {
  if (w.status !== 'Paid' || !canViewCare(user, w, ctx, 'read', store)) return { ok: false, why: 'Not found.' };
  const next = logged({ ...w, status: 'Received', receivedAt: ctx.now }, user.id, 'Receipt confirmed with the person', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

export function followUp(user: DemoUser, w: WelfareRequest, note: string, date: string | undefined, store: CareStore, ctx: CareCtx): Result<WelfareRequest> {
  if (!['Received', 'Follow up'].includes(w.status) || !canViewCare(user, w, ctx, 'read', store)) return { ok: false, why: 'Not found.' };
  if (!note.trim()) return { ok: false, why: 'Write the follow up.' };
  const next = logged({ ...w, status: 'Follow up', followUp: note.trim(), followUpDate: date || undefined }, user.id, 'Follow up recorded', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

export function closeWelfare(user: DemoUser, w: WelfareRequest, store: CareStore, ctx: CareCtx): Result<WelfareRequest> {
  if (!['Received', 'Follow up'].includes(w.status) || !canViewCare(user, w, ctx, 'read', store)) return { ok: false, why: 'Not found.' };
  const next = logged({ ...w, status: 'Closed' }, user.id, 'Closed', ctx.now);
  return { ok: true, store: put(store, next), value: next };
}

/** Budget left for a ledger this year. Counts approved help onward; never shows who was helped. */
export function budgetLeft(store: CareStore, ledger: BranchId | 'hq', budget: number, year: string) {
  const used = store.welfare
    .filter((w) => (w.level === 'hq' ? 'hq' : w.branchId) === ledger && w.createdAt.startsWith(year) && ['Approved', 'Paid', 'Received', 'Follow up', 'Closed'].includes(w.status))
    .reduce((t, w) => t + w.amount, 0);
  return { budget, used, left: budget - used };
}

export const welfareFor = (user: DemoUser, store: CareStore, ctx: CareCtx) => visibleCare(user, store.welfare, ctx, 'read', store);
export const approverName = (w: WelfareRequest) => (w.approvedBy ? USER_BY_ID[w.approvedBy]?.name : undefined);
