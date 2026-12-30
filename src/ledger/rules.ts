import { Campaign, LedgerId, Pledge, PledgeFrequency, fmtGhs } from '../data/financeData';
import {
  Actor,
  DuesExemption,
  DuesOften,
  DuesPlan,
  GivingAudit,
  GivingState,
  Income,
  LedgerEntry,
  LedgerReversal,
  LedgerSource,
  METHOD_FINANCE,
  MonthState,
  ONLINE,
  PURPOSE_CATEGORY,
  PayMethod,
  PaymentSubmission,
  PledgeChange,
  PledgeTerms,
  ProjectDetails,
  ProjectStatus,
  Proof,
  Purpose,
  SubmissionItem,
  ScheduleKind,
  SubmissionStatus,
} from './types';

/**
 * The member giving rules. Every function is pure: it takes the state and returns a new one,
 * plus any income records to add to Finance. Confirming adds both or neither.
 * SERVER: each check here runs again on the server; hiding a button is not enough.
 */

export type Result<T> = ({ ok: true; state: GivingState } & T) | { ok: false; why: string; code?: 'duplicate-ref' | 'maybe-duplicate' | 'over-pledge' | 'not-allowed' };

/** What the rules need from Finance and People. */
export interface Ctx {
  today: string;
  pledges: Pledge[];
  campaigns: Campaign[];
  /** Existing income records, to keep every payment counted once. */
  income: Income[];
  /** Weeks or months already submitted or closed: late confirmations post to the open period. */
  isLocked: (ledgerId: LedgerId, date: string) => boolean;
  /** The member's home branch, for who may see their ledger. */
  memberBranch: (memberId: string) => LedgerId | undefined;
}

export const FLAG_DAYS = 3;
export const PROOF_MAX_KB = 5 * 1024;
export const PROOF_LINK_MINUTES = 5;
const LIVE: SubmissionStatus[] = ['Waiting', 'Need more details'];

const no = (why: string, code?: Extract<Result<object>, { ok: false }>['code']) => ({ ok: false as const, why, code });
const sum = (list: { amount: number }[]) => list.reduce((a, x) => a + x.amount, 0);
const day = (iso: string) => iso.slice(0, 10);

export function emptyState(): GivingState {
  return { seq: 0, submissions: [], ledger: [], reversals: [], merged: {}, pledgeTerms: {}, pledgeChanges: [], projects: {}, duesPlans: [], exemptions: [], queries: [], audit: [], statementNotes: {} };
}

/** References are unique per way of paying, ignoring spaces, punctuation and capitals ("MP261223.0815" = "mp 2612230815"). */
export const normRef = (ref: string) => ref.replace(/[^a-z0-9]+/gi, '').toLowerCase();

/** The member record a merged id now points to. */
export function resolveId(s: GivingState, id: string): string {
  let cur = id;
  for (let i = 0; i < 10 && s.merged[cur]; i++) cur = s.merged[cur];
  return cur;
}

function audit(s: GivingState, by: string, action: string, target: string, at: string, before?: string, after?: string): GivingState {
  const row: GivingAudit = { at, by, action, target, before, after };
  return { ...s, audit: [row, ...s.audit] };
}

function next(s: GivingState, prefix: string): [string, GivingState] {
  return [`${prefix}-${s.seq + 1}`, { ...s, seq: s.seq + 1 }];
}

/* ---------------- who may do what ---------------- */

const TITLES = /^(mr|mrs|ms|miss|dr|rev|pastor|bro|sis|minister|elder|deacon|deaconess)\.?\s+/i;
const bareName = (n: string) => n.trim().replace(TITLES, '').replace(/\s+/g, ' ').toLowerCase();

/** A payment in the actor's own name: their own record, or their own name when the record is not known. */
export function isOwn(s: GivingState, a: Actor, memberId: string, memberName?: string): boolean {
  if (a.personId && resolveId(s, a.personId) === resolveId(s, memberId)) return true;
  return !!memberName && bareName(a.name) === bareName(memberName);
}

export const isFinance = (a: Actor) => a.role === 'branch-treasurer' || a.role === 'hq-finance';

/** Finance work for one branch: HQ finance everywhere, a branch treasurer for their own branch only. */
export const inScope = (a: Actor, branchId: LedgerId | undefined) => a.role === 'hq-finance' || (a.role === 'branch-treasurer' && !!branchId && a.branchId === branchId);

/**
 * Who may see one member's ledger, statement or proof: the member, their branch treasurer, HQ finance.
 * Admin, pastors and leaders see totals only.
 */
export function canSeeMember(a: Actor, memberId: string, ctx: Pick<Ctx, 'memberBranch'>): boolean {
  if (a.role === 'member') return !!a.personId && a.personId === memberId;
  return inScope(a, ctx.memberBranch(memberId));
}

/** Opening someone else's ledger is recorded. */
export function openLedger(s: GivingState, a: Actor, memberId: string, ctx: Pick<Ctx, 'memberBranch'>, at: string): Result<{ lines: LedgerEntry[] }> {
  if (!canSeeMember(a, memberId, ctx)) return no('You cannot open this ledger.', 'not-allowed');
  const state = a.personId === memberId ? s : audit(s, a.name, 'Opened ledger', memberId, at);
  return { ok: true, state, lines: ledgerOf(s, memberId) };
}

/** Proof images open through a link that expires after a few minutes. */
export function proofLink(s: GivingState, a: Actor, submissionId: string, ctx: Pick<Ctx, 'memberBranch'>, at: string): Result<{ url: string; expires: string }> {
  const sub = s.submissions.find((x) => x.id === submissionId);
  if (!sub?.proof) return no('No screenshot.');
  const allowed = canSeeMember(a, sub.memberId, ctx) || inScope(a, sub.branchId);
  if (!allowed) return no('You cannot open this screenshot.', 'not-allowed');
  const expires = new Date(Date.parse(at) + PROOF_LINK_MINUTES * 60000).toISOString();
  // SERVER: a signed, private storage link. In the browser it only names the file.
  const url = `proof:${sub.proof.id}?until=${encodeURIComponent(expires)}`;
  return { ok: true, state: audit(s, a.name, 'Opened screenshot', sub.id, at), url, expires };
}

export function proofProblem(p: Pick<Proof, 'kind' | 'sizeKb'>): string {
  if (!['jpg', 'png', 'pdf'].includes(p.kind)) return 'Use a JPG, PNG or PDF.';
  if (p.sizeKb > PROOF_MAX_KB) return 'The file must be 5 MB or smaller.';
  return '';
}

/* ---------------- pledges ---------------- */

/** What the member has pledged now: the original, or the last agreed change. */
export function pledgeAmount(s: GivingState, p: Pledge): number {
  const done = s.pledgeChanges.filter((c) => c.pledgeId === p.id && (c.status === 'Done' || c.status === 'Agreed'));
  return done.length ? done[done.length - 1].to : p.amount;
}

/** Paid towards a pledge: paper records before the system, plus confirmed ledger lines. */
export function pledgePaid(s: GivingState, p: Pledge): number {
  return p.paidBefore + sum(s.ledger.filter((l) => l.pledgeId === p.id));
}

export function projectStatus(s: GivingState, campaignId: string) {
  return s.projects[campaignId]?.status ?? 'Open';
}

/** The member's own pledges they can still pay towards (a closed project still takes payments). */
export function openPledges(s: GivingState, memberId: string, ctx: Pick<Ctx, 'pledges'>): Pledge[] {
  return ctx.pledges.filter((p) => resolveId(s, p.personId) === resolveId(s, memberId) && !['Cancelled', 'Draft'].includes(projectStatus(s, p.campaignId)) && pledgeAmount(s, p) > pledgePaid(s, p));
}

/* ---------------- logging a payment ---------------- */

export interface LogInput {
  clientKey: string;
  memberId: string;
  memberName: string;
  branchId: LedgerId;
  method: PayMethod;
  datePaid: string;
  items: SubmissionItem[];
  total: number;
  reference?: string;
  senderName?: string;
  service?: string;
  receivedBy?: string;
  envelope?: string;
  proof?: Proof;
  /** The member checked the duplicate warning and it is a different payment. */
  sure?: boolean;
}

function itemsProblem(s: GivingState, items: SubmissionItem[], total: number, memberId: string, ctx: Pick<Ctx, 'pledges'>): string {
  if (!items.length) return 'Choose what it is for.';
  if (!Number.isInteger(total) || total <= 0) return 'Enter the amount.';
  for (const it of items) {
    if (!Number.isInteger(it.amount) || it.amount <= 0) return 'Each part needs an amount.';
    if (it.purpose === 'tithe' && !/^\d{4}-\d{2}$/.test(it.month ?? '')) return 'Choose the month the tithe is for.';
    if (it.purpose === 'welfare' && !it.months?.length) return 'Choose the month or months for welfare dues.';
    if (it.purpose === 'pledge' && !it.projectId) {
      const open = openPledges(s, memberId, ctx);
      if (!open.some((p) => p.id === it.pledgeId)) return 'Choose one of your open pledges.';
    }
  }
  if (sum(items) !== total) return `The parts add up to ${fmtGhs(sum(items))}, not ${fmtGhs(total)}.`;
  return '';
}

/** Is this reference already used, by a payment someone logged or by income Finance recorded? */
function refTaken(s: GivingState, method: PayMethod, ref: string, ctx: Pick<Ctx, 'income'>, except?: string): boolean {
  const key = normRef(ref);
  if (s.submissions.some((x) => x.id !== except && x.reference && x.method === method && normRef(x.reference) === key && !['Cancelled', 'Not confirmed'].includes(x.status))) return true;
  const fin = METHOD_FINANCE[method];
  return ctx.income.some((e) => e.method === fin && !!e.reference && e.type === 'Income' && !e.reversalOf && normRef(e.reference) === key);
}

/**
 * A member (or a treasurer for them) logs a payment. It is a claim: Waiting, and counted nowhere.
 * Sending the same clientKey again returns the same payment.
 */
/** Finance settings for logging: which ways of paying members may log, and which need a screenshot. */
export interface LogRules {
  methods?: PayMethod[];
  proofFor?: PayMethod[];
}

export function logPayment(s: GivingState, input: LogInput, a: Actor, ctx: Ctx, at: string, rules: LogRules = {}): Result<{ submission: PaymentSubmission; again?: boolean }> {
  const same = s.submissions.find((x) => x.clientKey === input.clientKey);
  if (same) return { ok: true, state: s, submission: same, again: true };
  if (a.role === 'member' ? a.personId !== input.memberId : !inScope(a, input.branchId)) return no('You cannot log a payment for this person.', 'not-allowed');
  const problem = itemsProblem(s, input.items, input.total, input.memberId, ctx);
  if (problem) return no(problem);
  if (!input.datePaid || input.datePaid > ctx.today) return no('The date paid cannot be in the future.');
  const online = ONLINE.includes(input.method);
  const reference = input.reference?.trim();
  if (online && !reference) return no('Enter the transaction reference.');
  // Never say who logged it.
  if (online && reference && refTaken(s, input.method, reference, ctx)) return no('This reference has already been logged.', 'duplicate-ref');
  if (input.proof && proofProblem(input.proof)) return no(proofProblem(input.proof));
  if (rules.methods && !rules.methods.includes(input.method)) return no('This way of paying cannot be logged in the app. Please ask the finance team.');
  if (rules.proofFor?.includes(input.method) && !input.proof) return no('Add a screenshot or receipt of the payment.');
  for (const it of input.items) {
    const pledge = it.pledgeId ? ctx.pledges.find((p) => p.id === it.pledgeId) : undefined;
    const project = pledge?.campaignId ?? it.projectId;
    if (project && projectStatus(s, project) === 'Cancelled') return no('This project was cancelled and takes no more payments.');
  }
  if (!input.sure && (s.submissions.some((x) => resolveId(s, x.memberId) === resolveId(s, input.memberId) && x.total === input.total && x.datePaid === input.datePaid && !['Cancelled', 'Not confirmed'].includes(x.status)) || ctx.income.some((e) => e.amount === input.total && e.date === input.datePaid && !!e.giverId && e.status === 'Posted' && resolveId(s, e.giverId) === resolveId(s, input.memberId))))
    return no(`A payment of ${fmtGhs(input.total)} on this date is already in your ledger. Please check it is not the same one.`, 'maybe-duplicate');

  const [id, s1] = next(s, 'ps');
  const submission: PaymentSubmission = {
    id,
    clientKey: input.clientKey,
    memberId: input.memberId,
    memberName: input.memberName,
    loggedBy: a.name,
    loggedById: a.personId ?? a.name,
    branchId: input.branchId,
    total: input.total,
    method: input.method,
    datePaid: input.datePaid,
    reference: online ? reference : undefined,
    senderName: online ? input.senderName?.trim() || undefined : undefined,
    service: online ? undefined : input.service,
    receivedBy: online ? undefined : input.receivedBy?.trim() || undefined,
    envelope: online ? undefined : input.envelope?.trim() || undefined,
    proof: input.proof,
    items: input.items.map((it) => ({ ...it })),
    status: 'Waiting',
    history: [{ at, by: a.name, action: 'Sent' }],
    createdAt: at,
  };
  const state = audit({ ...s1, submissions: [submission, ...s1.submissions] }, a.name, 'Logged payment', id, at, undefined, `Waiting · ${fmtGhs(input.total)}`);
  return { ok: true, state, submission };
}

/* ---------------- finance: checking ---------------- */

function finding(s: GivingState, id: string, a: Actor): PaymentSubmission | string {
  const sub = s.submissions.find((x) => x.id === id);
  if (!sub) return 'Payment not found.';
  if (!isFinance(a) || !inScope(a, sub.branchId)) return 'Only finance for this branch can do this.';
  return sub;
}

function setSub(s: GivingState, sub: PaymentSubmission): GivingState {
  return { ...s, submissions: s.submissions.map((x) => (x.id === sub.id ? sub : x)) };
}

/** Correct the purpose, month or split before confirming. The member's original is kept and they are told. */
export function correctItems(s: GivingState, id: string, items: SubmissionItem[], a: Actor, ctx: Ctx, at: string, note?: string): Result<object> {
  const sub = finding(s, id, a);
  if (typeof sub === 'string') return no(sub);
  if (!LIVE.includes(sub.status)) return no('Only a payment still being checked can be changed.');
  const problem = itemsProblem(s, items, sub.total, sub.memberId, ctx);
  if (problem) return no(problem);
  const describe = (list: SubmissionItem[]) => list.map((i) => `${fmtGhs(i.amount)} ${PURPOSE_CATEGORY[i.purpose].toLowerCase()}${i.month ? ` ${i.month}` : ''}${i.months ? ` ${i.months.join(', ')}` : ''}`).join(' + ');
  const changed: PaymentSubmission = { ...sub, items: items.map((i) => ({ ...i })), originalItems: sub.originalItems ?? sub.items, history: [...sub.history, { at, by: a.name, action: 'Changed by finance', message: note || `Changed to ${describe(items)}.` }] };
  return { ok: true, state: audit(setSub(s, changed), a.name, 'Changed split', id, at, describe(sub.items), describe(items)) };
}

export function askDetails(s: GivingState, id: string, message: string, a: Actor, at: string): Result<object> {
  const sub = finding(s, id, a);
  if (typeof sub === 'string') return no(sub);
  if (!LIVE.includes(sub.status)) return no('This payment is no longer being checked.');
  if (!message.trim()) return no('Write what you need.');
  const changed: PaymentSubmission = { ...sub, status: 'Need more details', history: [...sub.history, { at, by: a.name, action: 'Asked for details', message: message.trim() }] };
  return { ok: true, state: audit(setSub(s, changed), a.name, 'Asked for details', id, at, sub.status, 'Need more details') };
}

/** The member answers and sends it again. */
export function reply(s: GivingState, id: string, a: Actor, ctx: Ctx, at: string, patch: { message?: string; reference?: string; proof?: Proof }): Result<object> {
  const sub = s.submissions.find((x) => x.id === id);
  if (!sub || a.personId !== sub.memberId) return no('Payment not found.', 'not-allowed');
  if (sub.status !== 'Need more details') return no('Finance has not asked for anything.');
  const reference = patch.reference?.trim() || sub.reference;
  if (patch.reference && reference && refTaken(s, sub.method, reference, ctx, sub.id)) return no('This reference has already been logged.', 'duplicate-ref');
  if (patch.proof && proofProblem(patch.proof)) return no(proofProblem(patch.proof));
  const changed: PaymentSubmission = { ...sub, reference, proof: patch.proof ?? sub.proof, status: 'Waiting', history: [...sub.history, { at, by: a.name, action: 'Replied', message: patch.message?.trim() || undefined }] };
  return { ok: true, state: audit(setSub(s, changed), a.name, 'Replied', id, at, sub.status, 'Waiting') };
}

export function notConfirm(s: GivingState, id: string, reason: string, a: Actor, at: string): Result<object> {
  const sub = finding(s, id, a);
  if (typeof sub === 'string') return no(sub);
  if (!LIVE.includes(sub.status)) return no('This payment is no longer being checked.');
  if (!reason.trim()) return no('Give a reason the member can read.');
  const changed: PaymentSubmission = { ...sub, status: 'Not confirmed', history: [...sub.history, { at, by: a.name, action: 'Not confirmed', message: reason.trim() }] };
  return { ok: true, state: audit(setSub(s, changed), a.name, 'Not confirmed', id, at, sub.status, 'Not confirmed') };
}

/** The member withdraws a payment while it is still Waiting. */
export function cancel(s: GivingState, id: string, a: Actor, at: string): Result<object> {
  const sub = s.submissions.find((x) => x.id === id);
  if (!sub || a.personId !== sub.memberId) return no('Payment not found.', 'not-allowed');
  if (!LIVE.includes(sub.status)) return no('Only a payment still waiting can be cancelled.');
  const changed: PaymentSubmission = { ...sub, status: 'Cancelled', history: [...sub.history, { at, by: a.name, action: 'Cancelled' }] };
  return { ok: true, state: audit(setSub(s, changed), a.name, 'Cancelled', id, at, sub.status, 'Cancelled') };
}

/* ---------------- posting: income and ledger together ---------------- */

interface Post {
  memberId: string;
  memberName: string;
  branchId: LedgerId;
  method: PayMethod;
  datePaid: string;
  reference?: string;
  item: SubmissionItem;
  source: LedgerSource;
  submissionId?: string;
}

/** One income record in Finance and one ledger line, linked to each other. */
function post(s: GivingState, p: Post, a: Actor, ctx: Ctx, at: string): [GivingState, Income, LedgerEntry] {
  const [incomeId, s1] = next(s, 'fe-giv');
  const [lineId, s2] = next(s1, 'gl');
  // A closed week or month keeps its figures: the income goes into the open period with the real date kept.
  const late = ctx.isLocked(p.branchId, p.datePaid);
  const pledge = p.item.pledgeId ? ctx.pledges.find((x) => x.id === p.item.pledgeId) : undefined;
  const income: Income = {
    id: incomeId,
    ledgerId: p.branchId,
    type: 'Income',
    date: late ? ctx.today : p.datePaid,
    category: PURPOSE_CATEGORY[p.item.purpose],
    method: METHOD_FINANCE[p.method],
    amount: p.item.amount,
    giverId: p.memberId,
    giverName: p.memberName,
    reference: p.reference,
    note: [late ? `Paid ${p.datePaid}` : '', p.item.month ? `For ${p.item.month}` : '', p.item.months ? `For ${p.item.months.join(', ')}` : '', pledge && s.projects[pledge.campaignId]?.treasury === 'hq' && p.branchId !== 'hq' ? 'Whole church project: remit to HQ' : ''].filter(Boolean).join(' · ') || undefined,
    pledgeId: p.item.pledgeId,
    projectId: p.item.projectId,
    source: p.source === 'portal' ? 'Member portal' : p.source === 'online payment' ? 'Online' : 'Manual',
    status: 'Posted',
    recordedBy: a.name,
    recordedAt: at,
  };
  const line: LedgerEntry = {
    id: lineId,
    memberId: p.memberId,
    purpose: p.item.purpose,
    amount: p.item.amount,
    datePaid: p.datePaid,
    datePosted: day(at),
    month: p.item.month,
    months: p.item.months,
    pledgeId: p.item.pledgeId,
    projectId: p.item.projectId,
    method: p.method,
    source: p.source,
    branchId: p.branchId,
    incomeId,
    submissionId: p.submissionId,
    by: a.name,
  };
  return [{ ...s2, ledger: [line, ...s2.ledger] }, income, line];
}

export type OverPledge = 'raise' | 'extra';

/** Pledge parts that would take a pledge past what was promised. */
export function overPledges(s: GivingState, items: SubmissionItem[], ctx: Pick<Ctx, 'pledges'>): string[] {
  const extra: Record<string, number> = {};
  for (const it of items) if (it.pledgeId) extra[it.pledgeId] = (extra[it.pledgeId] ?? 0) + it.amount;
  return Object.entries(extra)
    .filter(([id, amt]) => {
      const p = ctx.pledges.find((x) => x.id === id);
      return p && pledgePaid(s, p) + amt > pledgeAmount(s, p);
    })
    .map(([id]) => id);
}

/**
 * Confirm a payment: one income record per part, and one ledger line per part, linked. All or nothing.
 * Nobody confirms a payment in their own name.
 */
export function confirm(s: GivingState, id: string, a: Actor, ctx: Ctx, at: string, opts: { overPledge?: OverPledge } = {}): Result<{ income: Income[]; submission: PaymentSubmission }> {
  const sub = finding(s, id, a);
  if (typeof sub === 'string') return no(sub, 'not-allowed');
  if (isOwn(s, a, sub.memberId, sub.memberName)) return no('You cannot confirm a payment in your own name.', 'not-allowed');
  if (!LIVE.includes(sub.status)) return no('This payment is no longer being checked.');
  for (const it of sub.items) {
    const pledge = it.pledgeId ? ctx.pledges.find((p) => p.id === it.pledgeId) : undefined;
    const project = pledge?.campaignId ?? it.projectId;
    if (project && projectStatus(s, project) === 'Cancelled') return no('The project was cancelled. Decide what to do with this money before confirming.');
  }
  let state = s;
  let items = sub.items;
  const over = overPledges(s, items, ctx);
  if (over.length) {
    if (!opts.overPledge) return no('This pays more than was pledged. Choose: raise the pledge, record the extra as giving to the project, or change the split.', 'over-pledge');
    if (opts.overPledge === 'raise') {
      for (const pid of over) {
        const p = ctx.pledges.find((x) => x.id === pid)!;
        const paid = pledgePaid(state, p) + sum(items.filter((i) => i.pledgeId === pid));
        const [cid, s1] = next(state, 'pc');
        const change: PledgeChange = { id: cid, pledgeId: pid, kind: 'increase', from: pledgeAmount(state, p), to: paid, reason: 'Paid more than pledged', status: 'Agreed', by: a.name, at };
        state = audit({ ...s1, pledgeChanges: [...s1.pledgeChanges, change] }, a.name, 'Raised pledge', pid, at, fmtGhs(change.from), fmtGhs(change.to));
      }
    } else {
      // The part above the pledge becomes extra giving to the project.
      items = items.flatMap((it) => {
        if (!it.pledgeId || !over.includes(it.pledgeId)) return [it];
        const p = ctx.pledges.find((x) => x.id === it.pledgeId)!;
        const room = Math.max(0, pledgeAmount(state, p) - pledgePaid(state, p));
        const parts: SubmissionItem[] = [];
        if (room > 0) parts.push({ ...it, amount: Math.min(room, it.amount) });
        if (it.amount > room) parts.push({ purpose: 'pledge', amount: it.amount - room, projectId: p.campaignId });
        return parts;
      });
    }
  }
  const income: Income[] = [];
  const lineIds: string[] = [];
  for (const item of items) {
    const [s2, inc, line] = post(state, { memberId: sub.memberId, memberName: sub.memberName, branchId: sub.branchId, method: sub.method, datePaid: sub.datePaid, reference: sub.reference, item, source: 'portal', submissionId: sub.id }, a, ctx, at);
    state = s2;
    income.push(inc);
    lineIds.push(line.id);
  }
  const done: PaymentSubmission = { ...sub, items, status: 'Confirmed', incomeIds: income.map((i) => i.id), history: [...sub.history, { at, by: a.name, action: 'Confirmed' }] };
  state = audit(setSub(state, done), a.name, 'Confirmed', id, at, sub.status, `Confirmed · ${lineIds.join(', ')}`);
  return { ok: true, state, income, submission: done };
}

/**
 * A payment entered by a treasurer (tithe entry, bulk tithe, income drawer) goes straight to the member's ledger.
 * Anonymous giving never does, and an income record is only ever in one ledger line.
 */
export function recordFromIncome(s: GivingState, inc: Income, a: Actor, at: string, source: LedgerSource = 'treasurer'): Result<{ line?: LedgerEntry }> {
  if (inc.anonymous || !inc.giverId) return { ok: true, state: s };
  const purpose = (Object.keys(PURPOSE_CATEGORY) as Purpose[]).find((k) => PURPOSE_CATEGORY[k] === inc.category);
  if (!purpose || inc.type !== 'Income' || inc.status !== 'Posted') return { ok: true, state: s };
  if (s.ledger.some((l) => l.incomeId === inc.id)) return { ok: true, state: s };
  if (inc.reversalOf) {
    const orig = s.ledger.find((l) => l.incomeId === inc.reversalOf);
    if (!orig) return { ok: true, state: s };
    const [lineId, s1] = next(s, 'gl');
    const line: LedgerEntry = { ...orig, id: lineId, amount: inc.amount, datePosted: day(at), incomeId: inc.id, reversalOf: orig.id, reason: inc.note, source, submissionId: undefined, by: inc.recordedBy };
    return { ok: true, state: { ...s1, ledger: [line, ...s1.ledger] }, line };
  }
  const [lineId, s1] = next(s, 'gl');
  const method = (Object.keys(METHOD_FINANCE) as PayMethod[]).find((k) => METHOD_FINANCE[k] === inc.method) ?? 'cash';
  const month = purpose === 'tithe' ? inc.date.slice(0, 7) : undefined;
  const months = purpose === 'welfare' ? [inc.date.slice(0, 7)] : undefined;
  const line: LedgerEntry = { id: lineId, memberId: inc.giverId, purpose, amount: inc.amount, datePaid: inc.date, datePosted: day(inc.recordedAt || at), month, months, pledgeId: inc.pledgeId, projectId: inc.projectId, method, source, branchId: inc.ledgerId, incomeId: inc.id, by: inc.recordedBy };
  return { ok: true, state: audit({ ...s1, ledger: [line, ...s1.ledger] }, a.name, 'Posted to ledger', inc.giverId, at, undefined, `${inc.category} ${fmtGhs(inc.amount)}`), line };
}

/** Many treasurer entries at once (opening the app, bulk tithe): one pass, same result as recordFromIncome for each. */
export function recordManyFromIncome(s: GivingState, list: Income[]): GivingState {
  const byIncome = new Map(s.ledger.map((l) => [l.incomeId, l]));
  const added: LedgerEntry[] = [];
  let seq = s.seq;
  // Originals first, so reversals find the line they correct.
  const sorted = [...list].sort((x, y) => Number(!!x.reversalOf) - Number(!!y.reversalOf));
  for (const inc of sorted) {
    if (inc.anonymous || !inc.giverId || inc.type !== 'Income' || inc.status !== 'Posted' || byIncome.has(inc.id)) continue;
    const purpose = (Object.keys(PURPOSE_CATEGORY) as Purpose[]).find((k) => PURPOSE_CATEGORY[k] === inc.category);
    if (!purpose) continue;
    let line: LedgerEntry;
    if (inc.reversalOf) {
      const orig = byIncome.get(inc.reversalOf);
      if (!orig) continue;
      line = { ...orig, id: `gl-${++seq}`, amount: inc.amount, datePosted: day(inc.recordedAt), incomeId: inc.id, reversalOf: orig.id, reason: inc.note, source: 'treasurer', submissionId: undefined, by: inc.recordedBy };
    } else {
      const method = (Object.keys(METHOD_FINANCE) as PayMethod[]).find((k) => METHOD_FINANCE[k] === inc.method) ?? 'cash';
      line = { id: `gl-${++seq}`, memberId: inc.giverId, purpose, amount: inc.amount, datePaid: inc.date, datePosted: day(inc.recordedAt), month: purpose === 'tithe' ? inc.date.slice(0, 7) : undefined, months: purpose === 'welfare' ? [inc.date.slice(0, 7)] : undefined, pledgeId: inc.pledgeId, projectId: inc.projectId, method, source: 'treasurer', branchId: inc.ledgerId, incomeId: inc.id, by: inc.recordedBy };
    }
    byIncome.set(inc.id, line);
    added.push(line);
  }
  return added.length ? { ...s, seq, ledger: [...added.reverse(), ...s.ledger] } : s;
}

/** A treasurer adds a payment for a member who has no phone or paid in person. Posted at once. */
export function addForMember(s: GivingState, input: Omit<LogInput, 'clientKey' | 'sure' | 'proof'>, a: Actor, ctx: Ctx, at: string): Result<{ income: Income[] }> {
  if (!isFinance(a) || !inScope(a, input.branchId)) return no('Only finance for this branch can do this.', 'not-allowed');
  if (isOwn(s, a, input.memberId, input.memberName)) return no('You cannot record a payment in your own name.', 'not-allowed');
  const problem = itemsProblem(s, input.items, input.total, input.memberId, ctx);
  if (problem) return no(problem);
  if (input.datePaid > ctx.today) return no('The date paid cannot be in the future.');
  if (input.reference && refTaken(s, input.method, input.reference, ctx)) return no('This reference has already been recorded.', 'duplicate-ref');
  let state = s;
  const income: Income[] = [];
  for (const item of input.items) {
    const [s2, inc] = post(state, { ...input, item, source: 'treasurer' }, a, ctx, at);
    state = s2;
    income.push(inc);
  }
  return { ok: true, state: audit(state, a.name, 'Recorded payment for member', input.memberId, at, undefined, fmtGhs(input.total)), income };
}

/* ---------------- ready for a payment provider ---------------- */

/** What a provider's server tells our server once it has verified a payment. */
export interface VerifiedPayment {
  provider: string;
  reference: string;
  memberId: string;
  memberName: string;
  branchId: LedgerId;
  method: PayMethod;
  datePaid: string;
  items: SubmissionItem[];
}

/**
 * The connection point for a payment provider. SERVER ONLY: called by the provider's webhook after the server has
 * verified the payment with the provider. It confirms automatically, into the same ledger and books.
 * Nothing in the app calls it: online payment is not built or faked yet.
 */
export function postVerified(s: GivingState, v: VerifiedPayment, ctx: Ctx, at: string): Result<{ income: Income[] }> {
  if (refTaken(s, v.method, v.reference, ctx)) return no('Already recorded.', 'duplicate-ref');
  const system: Actor = { name: `${v.provider} (verified)`, role: 'hq-finance' };
  let state = s;
  const income: Income[] = [];
  for (const item of v.items) {
    const [s2, inc] = post(state, { ...v, item, source: 'online payment' }, system, ctx, at);
    state = s2;
    income.push(inc);
  }
  return { ok: true, state: audit(state, system.name, 'Confirmed by provider', v.memberId, at, undefined, v.reference), income };
}

/* ---------------- matching: one payment, counted once ---------------- */

/** Income already recorded that looks like this logged payment: same reference, or same person, amount and close date. */
export function matchesFor(s: GivingState, sub: PaymentSubmission, ctx: Pick<Ctx, 'income'>): Income[] {
  const near = (d: string) => Math.abs(Date.parse(d) - Date.parse(sub.datePaid)) <= FLAG_DAYS * 86400000;
  return ctx.income.filter(
    (e) =>
      e.type === 'Income' &&
      e.status === 'Posted' &&
      !e.reversalOf &&
      e.amount > 0 &&
      ((!!sub.reference && !!e.reference && normRef(e.reference) === normRef(sub.reference)) || (!!e.giverId && resolveId(s, e.giverId) === resolveId(s, sub.memberId) && e.amount === sub.total && near(e.date))),
  );
}

/** Waiting payments that look like the same money: another log or income already recorded. */
export function possibleDuplicates(s: GivingState, ctx: Pick<Ctx, 'income'>): PaymentSubmission[] {
  return s.submissions.filter((x) => LIVE.includes(x.status) && (matchesFor(s, x, ctx).length > 0 || s.submissions.some((y) => y.id !== x.id && y.status !== 'Cancelled' && resolveId(s, y.memberId) === resolveId(s, x.memberId) && y.total === x.total && y.datePaid === x.datePaid)));
}

/** Waiting payments a treasurer's new entry may be the same as, shown before they save it. */
export function waitingLike(s: GivingState, entry: { memberId: string; amount: number; date: string; reference?: string }): PaymentSubmission[] {
  return s.submissions.filter((x) => LIVE.includes(x.status) && ((!!entry.reference && !!x.reference && normRef(x.reference) === normRef(entry.reference)) || (resolveId(s, x.memberId) === resolveId(s, entry.memberId) && x.total === entry.amount && Math.abs(Date.parse(x.datePaid) - Date.parse(entry.date)) <= FLAG_DAYS * 86400000)));
}

/**
 * Link a logged payment to income Finance already recorded, instead of recording it twice.
 * The ledger keeps the one line it already has.
 */
export function linkToIncome(s: GivingState, id: string, incomeId: string, a: Actor, ctx: Ctx, at: string): Result<object> {
  const sub = finding(s, id, a);
  if (typeof sub === 'string') return no(sub, 'not-allowed');
  if (isOwn(s, a, sub.memberId, sub.memberName)) return no('You cannot confirm a payment in your own name.', 'not-allowed');
  if (!LIVE.includes(sub.status)) return no('This payment is no longer being checked.');
  const inc = ctx.income.find((e) => e.id === incomeId);
  if (!inc || !matchesFor(s, sub, ctx).some((e) => e.id === incomeId)) return no('That record does not match this payment.');
  if (s.submissions.some((x) => x.incomeIds?.includes(incomeId))) return no('That record is already linked to another payment.');
  let state = s;
  if (!s.ledger.some((l) => l.incomeId === incomeId)) {
    const r = recordFromIncome(s, inc, a, at);
    if (!r.ok) return r;
    state = r.state;
  }
  const done: PaymentSubmission = { ...sub, status: 'Confirmed', incomeIds: [incomeId], history: [...sub.history, { at, by: a.name, action: 'Confirmed', message: 'Matched to a payment already recorded by finance.' }] };
  return { ok: true, state: audit(setSub(state, done), a.name, 'Linked to income', id, at, sub.status, `Confirmed · ${incomeId}`) };
}

/* ---------------- reversals ---------------- */

export function requestReversal(s: GivingState, lineId: string, reason: string, a: Actor, at: string, correct?: LedgerReversal['correct']): Result<{ reversal: LedgerReversal }> {
  const line = s.ledger.find((l) => l.id === lineId);
  if (!line) return no('Entry not found.');
  if (!isFinance(a) || !inScope(a, line.branchId)) return no('Only finance for this branch can do this.', 'not-allowed');
  if (line.reversalOf || s.ledger.some((l) => l.reversalOf === lineId)) return no('This entry is already reversed.');
  if (s.reversals.some((r) => r.lineId === lineId && r.status === 'Pending')) return no('A reversal is already waiting for approval.');
  if (!reason.trim()) return no('Give the reason.');
  if (correct && (!Number.isInteger(correct.amount) || correct.amount <= 0)) return no('Enter the correct amount.');
  const [id, s1] = next(s, 'gr');
  const reversal: LedgerReversal = { id, lineId, reason: reason.trim(), correct, requestedBy: a.name, requestedAt: at, status: 'Pending' };
  return { ok: true, state: audit({ ...s1, reversals: [reversal, ...s1.reversals] }, a.name, 'Asked to reverse', lineId, at, fmtGhs(line.amount), reason.trim()), reversal };
}

/**
 * A second person in HQ finance approves: a negative line and negative income are added, then the correct entry.
 * The original stays, so the history shows what happened.
 */
export function decideReversal(s: GivingState, id: string, approve: boolean, a: Actor, ctx: Ctx, at: string): Result<{ income: Income[]; reversedIncome?: { id: string; reversedBy: string } }> {
  const req = s.reversals.find((r) => r.id === id);
  const line = req && s.ledger.find((l) => l.id === req.lineId);
  if (!req || !line || req.status !== 'Pending') return no('Request not found.');
  if (a.role !== 'hq-finance') return no('Only HQ finance approves reversals.', 'not-allowed');
  if (req.requestedBy === a.name) return no('Someone else must approve your request.', 'not-allowed');
  const setReq = (st: GivingState, status: LedgerReversal['status']) => ({ ...st, reversals: st.reversals.map((r) => (r.id === id ? { ...r, status, decidedBy: a.name, decidedAt: at } : r)) });
  if (!approve) return { ok: true, state: audit(setReq(s, 'Rejected'), a.name, 'Reversal declined', line.id, at), income: [] };
  const orig = ctx.income.find((e) => e.id === line.incomeId);
  const [incomeId, s1] = next(s, 'fe-giv');
  const [lineId, s2] = next(s1, 'gl');
  let state = s2;
  const neg: Income = {
    ...(orig ?? ({} as Income)),
    id: incomeId,
    ledgerId: line.branchId,
    type: 'Income',
    category: PURPOSE_CATEGORY[line.purpose],
    method: METHOD_FINANCE[line.method],
    amount: -line.amount,
    giverId: line.memberId,
    // Reversals post in the open period, never into a closed one.
    date: ctx.today,
    reversalOf: line.incomeId,
    reversedBy: undefined,
    note: `Reversal: ${req.reason}`,
    source: orig?.source ?? 'Manual',
    status: 'Posted',
    recordedBy: a.name,
    recordedAt: at,
  };
  const negLine: LedgerEntry = { ...line, id: lineId, amount: -line.amount, datePosted: day(at), incomeId, reversalOf: line.id, reason: req.reason, by: a.name };
  state = { ...state, ledger: [negLine, ...state.ledger] };
  const income = [neg];
  if (req.correct) {
    const sub = line.submissionId ? s.submissions.find((x) => x.id === line.submissionId) : undefined;
    const [s3, inc] = post(state, { memberId: line.memberId, memberName: orig?.giverName ?? sub?.memberName ?? '', branchId: line.branchId, method: line.method, datePaid: line.datePaid, reference: undefined, item: req.correct, source: line.source, submissionId: line.submissionId }, a, ctx, at);
    state = s3;
    income.push(inc);
  }
  // A payment whose every line is reversed shows as Reversed.
  if (line.submissionId) {
    const sub = state.submissions.find((x) => x.id === line.submissionId);
    const mine = state.ledger.filter((l) => l.submissionId === line.submissionId && !l.reversalOf);
    const allReversed = mine.every((l) => state.ledger.some((r) => r.reversalOf === l.id)) && !req.correct;
    if (sub && allReversed) state = setSub(state, { ...sub, status: 'Reversed', history: [...sub.history, { at, by: a.name, action: 'Reversed', message: req.reason }] });
    else if (sub) state = setSub(state, { ...sub, history: [...sub.history, { at, by: a.name, action: 'Corrected', message: req.reason }] });
  }
  state = audit(setReq(state, 'Approved'), a.name, 'Reversal approved', line.id, at, fmtGhs(line.amount), req.correct ? fmtGhs(req.correct.amount) : fmtGhs(0));
  return { ok: true, state, income, reversedIncome: { id: line.incomeId, reversedBy: incomeId } };
}

/* ---------------- totals: confirmed only, worked out from the ledger ---------------- */

export function ledgerOf(s: GivingState, memberId: string): LedgerEntry[] {
  const me = resolveId(s, memberId);
  return s.ledger.filter((l) => resolveId(s, l.memberId) === me).sort((a, b) => b.datePaid.localeCompare(a.datePaid) || b.id.localeCompare(a.id));
}

export function submissionsOf(s: GivingState, memberId: string): PaymentSubmission[] {
  const me = resolveId(s, memberId);
  return s.submissions.filter((x) => resolveId(s, x.memberId) === me);
}

/** Totals never include anything Waiting: they come from confirmed ledger lines only. */
export function totals(s: GivingState, memberId: string, year: string) {
  const lines = ledgerOf(s, memberId).filter((l) => l.datePaid.startsWith(year));
  const by = (p: Purpose) => sum(lines.filter((l) => l.purpose === p));
  return { tithe: by('tithe'), welfare: by('welfare'), pledge: by('pledge'), all: sum(lines) };
}

/** For the activity rules: yes or no only, never an amount. */
export function tithePaid(s: GivingState, memberId: string, month: string): boolean {
  const lines = ledgerOf(s, memberId).filter((l) => l.purpose === 'tithe' && (l.month ?? l.datePaid.slice(0, 7)) === month);
  return sum(lines) > 0;
}

/* ---------------- welfare dues ---------------- */

export function rateFor(plan: DuesPlan, month: string): number {
  const live = plan.rates.filter((r) => r.from <= month).sort((a, b) => a.from.localeCompare(b.from));
  return live.length ? live[live.length - 1].amount : 0;
}

/** A new rate starts this month or later; earlier months keep the rate they had. */
export function changeRate(s: GivingState, planId: string, from: string, amount: number, a: Actor, at: string, today: string): Result<object> {
  if (a.role !== 'hq-finance') return no('Only HQ finance changes dues.', 'not-allowed');
  const plan = s.duesPlans.find((p) => p.id === planId);
  if (!plan) return no('Plan not found.');
  if (from < today.slice(0, 7)) return no('A new rate can only start this month or later.');
  if (!Number.isInteger(amount) || amount <= 0) return no('Enter the new amount.');
  const before = rateFor(plan, from);
  const changed: DuesPlan = { ...plan, rates: [...plan.rates.filter((r) => r.from < from), { from, amount }] };
  const state = { ...s, duesPlans: s.duesPlans.map((p) => (p.id === planId ? changed : p)) };
  return { ok: true, state: audit(state, a.name, 'Changed dues rate', planId, at, `${fmtGhs(before)} a month`, `${fmtGhs(amount)} a month from ${from}`) };
}

const monthsOf = (year: string) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);

/** Paid towards each month: each welfare payment fills its months in order at that month's rate. */
function welfarePaid(s: GivingState, memberId: string, plan: DuesPlan): Record<string, number> {
  const paid: Record<string, number> = {};
  const lines = ledgerOf(s, memberId).filter((l) => l.purpose === 'welfare' && !l.reversalOf);
  for (const l of [...lines].reverse()) {
    let left = l.amount + sum(s.ledger.filter((r) => r.reversalOf === l.id));
    const months = [...(l.months ?? [l.datePaid.slice(0, 7)])].sort();
    months.forEach((m, i) => {
      const room = Math.max(0, rateFor(plan, m) - (paid[m] ?? 0));
      const put = i === months.length - 1 ? left : Math.min(room, left);
      paid[m] = (paid[m] ?? 0) + put;
      left -= put;
    });
  }
  return paid;
}

export function exemptIn(s: GivingState, memberId: string, planId: string, month: string): boolean {
  return s.exemptions.some((e) => resolveId(s, e.memberId) === resolveId(s, memberId) && e.planId === planId && e.from <= month && (!e.to || e.to >= month));
}

/** The 12 month grid. Waiting payments show as Waiting, never as Paid. */
export function duesMonths(s: GivingState, memberId: string, plan: DuesPlan, year: string): { month: string; state: MonthState; rate: number; paid: number }[] {
  const paid = welfarePaid(s, memberId, plan);
  const waiting = new Set(submissionsOf(s, memberId).filter((x) => LIVE.includes(x.status)).flatMap((x) => x.items.filter((i) => i.purpose === 'welfare').flatMap((i) => i.months ?? [])));
  return monthsOf(year).map((month) => {
    const rate = rateFor(plan, month);
    const got = paid[month] ?? 0;
    const state: MonthState = month < plan.start || !rate || exemptIn(s, memberId, plan.id, month) ? 'Not required' : got >= rate ? 'Paid' : waiting.has(month) ? 'Waiting' : got > 0 ? 'Part paid' : 'Not paid';
    return { month, state, rate, paid: got };
  });
}

/** The last month paid in an unbroken run from the plan's start (exempt months count as covered). */
export function paidUpTo(s: GivingState, memberId: string, plan: DuesPlan, today: string): string | null {
  const paid = welfarePaid(s, memberId, plan);
  let last: string | null = null;
  const end = Object.keys(paid).sort().pop() ?? today.slice(0, 7);
  for (let m = plan.start; m <= end; m = addMonth(m)) {
    if (exemptIn(s, memberId, plan.id, m) || (paid[m] ?? 0) >= rateFor(plan, m)) last = m;
    else break;
  }
  return last;
}

export function addMonth(m: string, n = 1): string {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/* ---------------- pledge changes ---------------- */

/** Raising a pledge happens at once; reducing or cancelling asks finance. */
export function changePledge(s: GivingState, pledge: Pledge, to: number, a: Actor, at: string, reason?: string): Result<{ change: PledgeChange }> {
  if (a.personId !== pledge.personId && !(isFinance(a))) return no('Pledge not found.', 'not-allowed');
  const from = pledgeAmount(s, pledge);
  if (!Number.isInteger(to) || to < 0 || to === from) return no('Enter the new amount.');
  const given = pledgePaid(s, pledge);
  if (to > 0 && to < given) return no(`${fmtGhs(given)} is already given. The new amount cannot be lower than that.`);
  if (s.pledgeChanges.some((c) => c.pledgeId === pledge.id && c.status === 'Requested')) return no('A change is already waiting for finance.');
  const kind: PledgeChange['kind'] = to > from ? 'increase' : to === 0 ? 'cancel' : 'reduce';
  const [id, s1] = next(s, 'pc');
  const change: PledgeChange = { id, pledgeId: pledge.id, kind, from, to, reason: reason?.trim() || undefined, status: kind === 'increase' ? 'Done' : 'Requested', by: a.name, at };
  return { ok: true, state: audit({ ...s1, pledgeChanges: [...s1.pledgeChanges, change] }, a.name, kind === 'increase' ? 'Raised pledge' : 'Asked to change pledge', pledge.id, at, fmtGhs(from), fmtGhs(to)), change };
}

export function decidePledgeChange(s: GivingState, id: string, agree: boolean, a: Actor, at: string): Result<object> {
  const c = s.pledgeChanges.find((x) => x.id === id);
  if (!c || c.status !== 'Requested') return no('Request not found.');
  if (!isFinance(a)) return no('Only finance can decide.', 'not-allowed');
  const state = { ...s, pledgeChanges: s.pledgeChanges.map((x) => (x.id === id ? { ...x, status: agree ? ('Agreed' as const) : ('Declined' as const) } : x)) };
  return { ok: true, state: audit(state, a.name, agree ? 'Agreed pledge change' : 'Declined pledge change', c.pledgeId, at, fmtGhs(c.from), agree ? fmtGhs(c.to) : fmtGhs(c.from)) };
}

/** Money already received for a cancelled project, for finance to decide on. Never moved automatically. */
export function heldForCancelled(s: GivingState, campaignId: string, ctx: Pick<Ctx, 'pledges'>): number {
  const ids = new Set(ctx.pledges.filter((p) => p.campaignId === campaignId).map((p) => p.id));
  return sum(s.ledger.filter((l) => (l.pledgeId && ids.has(l.pledgeId)) || l.projectId === campaignId));
}

/* ---------------- member records ---------------- */

/** Two member records merged: ledgers join without changing, losing or doubling a line. */
export function mergeMembers(s: GivingState, keepId: string, dropId: string, a: Actor, at: string): Result<object> {
  if (a.role !== 'hq-finance' && a.role !== 'admin') return no('Not allowed.', 'not-allowed');
  if (resolveId(s, keepId) === resolveId(s, dropId)) return no('These are the same record.');
  return { ok: true, state: audit({ ...s, merged: { ...s.merged, [dropId]: resolveId(s, keepId) } }, a.name, 'Merged ledgers', keepId, at, dropId, keepId) };
}

/** A member asks about an entry ("Something is wrong"). Only finance sees it. */
export function askAbout(s: GivingState, memberId: string, about: string, text: string, a: Actor, at: string): Result<object> {
  if (a.personId !== memberId) return no('Not allowed.', 'not-allowed');
  if (!text.trim()) return no('Say what looks wrong.');
  const [id, s1] = next(s, 'gq');
  return { ok: true, state: audit({ ...s1, queries: [{ id, memberId, about, text: text.trim(), at, status: 'Open' }, ...s1.queries] }, a.name, 'Asked about an entry', about, at) };
}

/** How long a payment has been waiting, in whole days. */
export const ageDays = (sub: PaymentSubmission, today: string) => Math.floor((Date.parse(today) - Date.parse(day(sub.createdAt))) / 86400000);
export const isLive = (sub: PaymentSubmission) => LIVE.includes(sub.status);

/* ---------------- pledge projects ---------------- */

export const SCHEDULE_WORDS: Record<ScheduleKind, string> = { once: 'Once', weekly: 'Weekly', monthly: 'Monthly', dates: 'On my own dates' };
const FREQUENCY: Record<ScheduleKind, PledgeFrequency> = { once: 'One-off', weekly: 'Weekly', monthly: 'Monthly', dates: 'Monthly' };
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const addMonthsTo = (d: string, n: number) => `${addMonth(d.slice(0, 7), n)}-${String(Math.min(28, Number(d.slice(8)))).padStart(2, '0')}`;

/** How a pledge is paid: the member's choice, or the paper card's frequency for pledges from before the app. */
export function scheduleOf(p: Pledge, terms?: PledgeTerms): ScheduleKind {
  return terms?.schedule ?? (p.frequency === 'One-off' ? 'once' : p.frequency === 'Weekly' ? 'weekly' : 'monthly');
}

/** The dates a pledge expects something, with the amount for each (split evenly, the remainder on the last). */
export function pledgeSchedule(p: Pledge, terms: PledgeTerms | undefined, amount: number): { date: string; amount: number }[] {
  const kind = scheduleOf(p, terms);
  let dates: string[] = [];
  if (kind === 'once') dates = [p.end];
  else if (kind === 'dates') dates = [...(terms?.dates ?? [])].sort();
  else {
    const months = !terms && p.frequency === 'Quarterly' ? 3 : 1;
    for (let d = p.start, i = 0; d <= p.end && i < 400; i++) {
      dates.push(d);
      d = kind === 'weekly' ? addDays(p.start, 7 * (i + 1)) : addMonthsTo(p.start, months * (i + 1));
    }
  }
  if (!dates.length) dates = [p.end];
  const each = Math.floor(amount / dates.length);
  return dates.map((date, i) => ({ date, amount: i === dates.length - 1 ? amount - each * (dates.length - 1) : each }));
}

export type PledgeStanding = 'Completed' | 'On track' | 'Behind' | 'Cancelled';

/** Pledged, paid, left to give, the next date, and (for finance only) whether it is on track. */
export function pledgeStanding(s: GivingState, p: Pledge, today: string) {
  const amount = pledgeAmount(s, p);
  const paid = pledgePaid(s, p);
  const left = Math.max(0, amount - paid);
  const schedule = pledgeSchedule(p, s.pledgeTerms[p.id], amount);
  let cum = 0;
  let dueNow = 0;
  let next: { date: string; amount: number } | undefined;
  for (const d of schedule) {
    cum += d.amount;
    if (d.date <= today) dueNow = cum;
    else if (!next && cum > paid) next = { date: d.date, amount: Math.min(d.amount, left) };
  }
  const status: PledgeStanding = amount === 0 ? 'Cancelled' : paid >= amount ? 'Completed' : paid >= dueNow * 0.9 ? 'On track' : 'Behind';
  return { amount, paid, left, next, status, schedule, pending: s.pledgeChanges.find((c) => c.pledgeId === p.id && c.status === 'Requested') };
}

/** Projects a member can pledge to now: open, between its dates, and for their branch. */
export function projectsFor(s: GivingState, campaigns: Campaign[], branch: LedgerId | undefined, today: string): Campaign[] {
  return campaigns.filter((c) => {
    const d = s.projects[c.id];
    return projectStatus(s, c.id) === 'Open' && c.start <= today && today <= c.end && (!d || d.branches === 'all' || (!!branch && d.branches.includes(branch)));
  });
}

export interface PledgeInput {
  campaignId: string;
  memberId: string;
  memberName: string;
  amount: number;
  schedule: ScheduleKind;
  start: string;
  dates?: string[];
  reminders: boolean;
}

/**
 * A member pledges in the app, or finance records a pledge made in church (a member or a visitor).
 * The pledge joins Finance's pledges; how it is paid and reminders stay with the ledger.
 */
export function makePledge(s: GivingState, input: PledgeInput, a: Actor, ctx: Ctx, at: string): Result<{ pledge: Pledge }> {
  const member = a.role === 'member';
  if (member ? a.personId !== input.memberId : !isFinance(a)) return no('You cannot make a pledge for this person.', 'not-allowed');
  const camp = ctx.campaigns.find((c) => c.id === input.campaignId);
  if (!camp) return no('Project not found.');
  const status = projectStatus(s, camp.id);
  if (status !== 'Open') return no(status === 'Draft' ? 'This project is not open yet.' : 'This project takes no new pledges.');
  if (ctx.today > camp.end) return no('This project has closed.');
  const branch = ctx.memberBranch(input.memberId);
  const d = s.projects[camp.id];
  if (d && d.branches !== 'all' && branch && !d.branches.includes(branch)) return no('This project is for other branches.');
  if (a.role === 'branch-treasurer' && branch && !inScope(a, branch)) return no('You record pledges for your own branch only.', 'not-allowed');
  if (!input.memberName.trim()) return no('Enter the name of the person pledging.');
  if (!Number.isInteger(input.amount) || input.amount <= 0) return no('Enter the amount.');
  if (d?.minimum && input.amount < d.minimum) return no(`The smallest pledge for this project is ${fmtGhs(d.minimum)}.`);
  if (ctx.pledges.some((p) => p.campaignId === camp.id && resolveId(s, p.personId) === resolveId(s, input.memberId) && pledgeAmount(s, p) > 0))
    return no(member ? 'You already have a pledge for this project. You can raise it instead.' : 'This person already has a pledge for this project.');
  if (!input.start || input.start > camp.end) return no(`Choose a start date before the project closes on ${camp.end}.`);
  if (member && input.start < ctx.today) return no('The start date cannot be in the past.');
  let end = input.schedule === 'once' ? input.start : camp.end;
  let dates: string[] | undefined;
  if (input.schedule === 'dates') {
    dates = [...new Set(input.dates ?? [])].sort();
    if (!dates.length) return no('Add at least one date.');
    if (dates[0] < input.start || dates[dates.length - 1] > camp.end) return no('Each date must be between the start date and the closing date.');
    end = dates[dates.length - 1];
  }
  const [id, s1] = next(s, 'pl-giv');
  const pledge: Pledge = { id, campaignId: camp.id, personId: input.memberId, personName: input.memberName.trim(), amount: input.amount, frequency: FREQUENCY[input.schedule], start: input.start, end, paidBefore: 0, createdBy: a.name, createdAt: at };
  const terms: PledgeTerms = { schedule: input.schedule, ...(dates ? { dates } : {}), reminders: input.reminders };
  return { ok: true, state: audit({ ...s1, pledgeTerms: { ...s1.pledgeTerms, [id]: terms } }, a.name, member ? 'Made pledge' : 'Recorded pledge', id, at, undefined, fmtGhs(input.amount)), pledge };
}

/** Reminders on or off for one pledge: the member's own, or finance for them. */
export function setReminders(s: GivingState, p: Pledge, on: boolean, a: Actor, at: string): Result<object> {
  if (a.personId !== p.personId && !isFinance(a)) return no('Pledge not found.', 'not-allowed');
  const terms = s.pledgeTerms[p.id] ?? { schedule: scheduleOf(p), reminders: false };
  return { ok: true, state: audit({ ...s, pledgeTerms: { ...s.pledgeTerms, [p.id]: { ...terms, reminders: on } } }, a.name, on ? 'Reminders on' : 'Reminders off', p.id, at) };
}

/** Kind reminders, only when the member wants them, and never more than once a month for a pledge. */
/** Never more than once a month for each pledge, whatever Settings says. */
export function canRemind(s: GivingState, p: Pledge, today: string, everyDays = 30): boolean {
  const terms = s.pledgeTerms[p.id];
  if (terms && !terms.reminders) return false;
  if (p.lastReminder && Date.parse(today) - Date.parse(p.lastReminder.slice(0, 10)) < Math.max(30, everyDays) * 86400000) return false;
  return pledgeStanding(s, p, today).left > 0;
}

/** Who sets up projects: HQ finance and admin for any; a branch treasurer for a project of their own branch only. */
export function canManageProject(a: Actor, d: Pick<ProjectDetails, 'branches' | 'treasury'>): boolean {
  if (a.role === 'hq-finance' || a.role === 'admin') return true;
  return a.role === 'branch-treasurer' && d.treasury === a.branchId && d.branches !== 'all' && d.branches.length === 1 && d.branches[0] === a.branchId;
}

export function saveProject(s: GivingState, campaignId: string, d: ProjectDetails, a: Actor, at: string): Result<object> {
  const before = s.projects[campaignId];
  if (!canManageProject(a, d) || (before && !canManageProject(a, before))) return no('You cannot manage this project.', 'not-allowed');
  if (d.branches !== 'all' && !d.branches.length) return no('Choose the whole church or at least one branch.');
  // Whole church projects go to the HQ treasury; a branch holds what it receives as money to remit.
  if (d.branches === 'all' && d.treasury !== 'hq') return no('Whole church projects are received by the HQ treasury.');
  if (d.minimum !== undefined && (!Number.isInteger(d.minimum) || d.minimum < 0)) return no('Enter a minimum of 0 or more.');
  if (d.suggested?.some((x) => !Number.isInteger(x) || x <= 0)) return no('Suggested amounts must be above 0.');
  const details: ProjectDetails = { ...d, status: before?.status ?? d.status };
  return { ok: true, state: audit({ ...s, projects: { ...s.projects, [campaignId]: details } }, a.name, before ? 'Changed project' : 'Created project', campaignId, at, before?.status, details.status) };
}

/** Where a project can go next. Completed and cancelled are final. */
export const PROJECT_NEXT: Record<ProjectStatus, ProjectStatus[]> = { Draft: ['Open', 'Cancelled'], Open: ['Closed', 'Completed', 'Cancelled'], Closed: ['Open', 'Completed', 'Cancelled'], Completed: [], Cancelled: [] };

/**
 * Open, close, complete or cancel. Cancelling stops new pledges and payments; money already received is
 * flagged for finance to decide on and never moved automatically.
 */
export function setProjectStatus(s: GivingState, campaignId: string, to: ProjectStatus, a: Actor, ctx: Pick<Ctx, 'pledges'>, at: string, reason?: string): Result<{ held: number }> {
  const d = s.projects[campaignId];
  if (!d) return no('Project not found.');
  if (!canManageProject(a, d)) return no('You cannot manage this project.', 'not-allowed');
  if (!PROJECT_NEXT[d.status].includes(to)) return no(`A project that is ${d.status.toLowerCase()} cannot be marked ${to.toLowerCase()}.`);
  if (to === 'Cancelled' && !reason?.trim()) return no('Give the reason for cancelling.');
  const held = to === 'Cancelled' ? heldForCancelled(s, campaignId, ctx) : 0;
  const state = audit({ ...s, projects: { ...s.projects, [campaignId]: { ...d, status: to, ...(to === 'Cancelled' ? { cancelReason: reason!.trim() } : {}) } } }, a.name, `Project ${to.toLowerCase()}`, campaignId, at, d.status, held ? `${to} · ${fmtGhs(held)} received, for finance to decide` : to);
  return { ok: true, state, held };
}

/** Target, pledged, received, left to give, pledgers and each month's money, from the ledger. */
export function projectTotals(s: GivingState, campaign: Campaign, ctx: Pick<Ctx, 'pledges'>) {
  const list = ctx.pledges.filter((p) => p.campaignId === campaign.id);
  const live = list.filter((p) => pledgeAmount(s, p) > 0);
  const ids = new Set(list.map((p) => p.id));
  const lines = s.ledger.filter((l) => (l.pledgeId && ids.has(l.pledgeId)) || l.projectId === campaign.id);
  const before = list.reduce((a, p) => a + p.paidBefore, 0);
  const byMonth: Record<string, number> = {};
  for (const l of lines) byMonth[l.datePaid.slice(0, 7)] = (byMonth[l.datePaid.slice(0, 7)] ?? 0) + l.amount;
  return {
    target: campaign.target,
    pledged: live.reduce((a, p) => a + pledgeAmount(s, p), 0),
    received: before + sum(lines),
    before,
    extra: sum(lines.filter((l) => !l.pledgeId)),
    left: live.reduce((a, p) => a + Math.max(0, pledgeAmount(s, p) - pledgePaid(s, p)), 0),
    pledgers: live.length,
    byMonth,
  };
}

/* ---------------- welfare dues ---------------- */

export const OFTEN_MONTHS: Record<DuesOften, number> = { Monthly: 1, Quarterly: 3, Yearly: 12 };
const ageOk = (plan: DuesPlan, age?: number) => age === undefined || age >= (plan.minAge ?? 18);

/** Who pays a plan: members of the right age in its branches. */
export function paysDues(plan: DuesPlan, branch: LedgerId | undefined, age?: number): boolean {
  return ageOk(plan, age) && (plan.branches === 'all' || (!!branch && plan.branches.includes(branch)));
}

/** Dues plans are set by HQ finance (Finance settings). */
export const canManageDues = (a: Actor) => a.role === 'hq-finance';

export type PlanInput = Pick<DuesPlan, 'name' | 'covers' | 'branches' | 'often' | 'minAge'> & { id?: string; start?: string; amount?: number };

/**
 * A new plan, or changes to one. The amount and start of an existing plan are not changed here: rates
 * change only through changeRate, from a month onwards, so past months keep what they were.
 */
export function savePlan(s: GivingState, input: PlanInput, a: Actor, at: string, today: string): Result<{ plan: DuesPlan }> {
  if (!canManageDues(a)) return no('Only HQ finance sets dues plans.', 'not-allowed');
  if (!input.name.trim()) return no('Name the plan.');
  if (input.branches !== 'all' && !input.branches.length) return no('Choose the whole church or at least one branch.');
  if (input.minAge !== undefined && (!Number.isInteger(input.minAge) || input.minAge < 0)) return no('Enter the youngest age that pays.');
  const before = input.id ? s.duesPlans.find((p) => p.id === input.id) : undefined;
  if (input.id && !before) return no('Plan not found.');
  if (before) {
    const plan: DuesPlan = { ...before, name: input.name.trim(), covers: input.covers.trim(), branches: input.branches, often: input.often, minAge: input.minAge };
    return { ok: true, state: audit({ ...s, duesPlans: s.duesPlans.map((p) => (p.id === plan.id ? plan : p)) }, a.name, 'Changed dues plan', plan.id, at), plan };
  }
  if (!input.start || !/^\d{4}-\d{2}$/.test(input.start) || input.start < today.slice(0, 7)) return no('A new plan starts this month or later.');
  if (!Number.isInteger(input.amount) || !input.amount || input.amount <= 0) return no('Enter the amount a month.');
  const [id, s1] = next(s, 'dues');
  const plan: DuesPlan = { id, name: input.name.trim(), covers: input.covers.trim(), branches: input.branches, often: input.often ?? 'Monthly', minAge: input.minAge ?? 18, start: input.start, rates: [{ from: input.start, amount: input.amount }] };
  return { ok: true, state: audit({ ...s1, duesPlans: [...s1.duesPlans, plan] }, a.name, 'Created dues plan', id, at, undefined, `${fmtGhs(input.amount)} a month from ${input.start}`), plan };
}

/** Finance excuses a member from dues for a time. The reason is private to finance; the member sees "Not required". */
export function exemptMember(s: GivingState, input: { memberId: string; planId: string; from: string; to?: string; reason: string }, a: Actor, ctx: Pick<Ctx, 'memberBranch'>, at: string): Result<{ exemption: DuesExemption }> {
  if (!isFinance(a)) return no('Only finance can do this.', 'not-allowed');
  const branch = ctx.memberBranch(input.memberId);
  if (a.role === 'branch-treasurer' && (!branch || !inScope(a, branch))) return no('You can only do this for your own branch.', 'not-allowed');
  if (!s.duesPlans.some((p) => p.id === input.planId)) return no('Plan not found.');
  if (!/^\d{4}-\d{2}$/.test(input.from)) return no('Choose the first month.');
  if (input.to && input.to < input.from) return no('The last month cannot be before the first.');
  if (!input.reason.trim()) return no('Give the reason. Only finance sees it.');
  const clash = s.exemptions.some((e) => resolveId(s, e.memberId) === resolveId(s, input.memberId) && e.planId === input.planId && e.from <= (input.to ?? '9999-12') && (!e.to || e.to >= input.from));
  if (clash) return no('This member is already excused for some of these months.');
  const [id, s1] = next(s, 'dx');
  const exemption: DuesExemption = { id, memberId: input.memberId, planId: input.planId, from: input.from, to: input.to || undefined, reason: input.reason.trim(), by: a.name };
  // The audit names the member and months, never the reason.
  return { ok: true, state: audit({ ...s1, exemptions: [...s1.exemptions, exemption] }, a.name, 'Excused from dues', input.memberId, at, undefined, `${input.from} to ${input.to ?? 'until ended'}`), exemption };
}

/** End an exemption after a month (from the next month the member pays again). */
export function endExemption(s: GivingState, id: string, lastMonth: string, a: Actor, ctx: Pick<Ctx, 'memberBranch'>, at: string): Result<object> {
  const e = s.exemptions.find((x) => x.id === id);
  if (!e) return no('Not found.');
  if (!isFinance(a)) return no('Only finance can do this.', 'not-allowed');
  const branch = ctx.memberBranch(e.memberId);
  if (a.role === 'branch-treasurer' && (!branch || !inScope(a, branch))) return no('You can only do this for your own branch.', 'not-allowed');
  if (lastMonth < e.from) return no('The last month cannot be before the first.');
  return { ok: true, state: audit({ ...s, exemptions: s.exemptions.map((x) => (x.id === id ? { ...x, to: lastMonth } : x)) }, a.name, 'Ended dues exemption', e.memberId, at, e.to ?? 'until ended', lastMonth) };
}

/** One member's dues: paid up to, months paid this year, months still to pay up to now, waiting, excused. */
export function duesRow(s: GivingState, memberId: string, plan: DuesPlan, today: string) {
  const now = today.slice(0, 7);
  const year = now.slice(0, 4);
  const months: { month: string; state: MonthState; rate: number; paid: number }[] = [];
  for (let y = Number(plan.start.slice(0, 4)); y <= Number(year); y++) months.push(...duesMonths(s, memberId, plan, String(y)));
  const due = months.filter((m) => m.month <= now);
  return {
    upTo: paidUpTo(s, memberId, plan, today),
    paidThisYear: months.filter((m) => m.month.startsWith(year) && m.state === 'Paid').length,
    left: due.filter((m) => m.state === 'Not paid' || m.state === 'Part paid' || m.state === 'Waiting').length,
    owing: due.filter((m) => m.state !== 'Not required').reduce((a, m) => a + Math.max(0, m.rate - m.paid), 0),
    waiting: due.filter((m) => m.state === 'Waiting').length,
    exempt: exemptIn(s, memberId, plan.id, now),
    exemption: s.exemptions.find((e) => resolveId(s, e.memberId) === resolveId(s, memberId) && e.planId === plan.id && e.from <= now && (!e.to || e.to >= now)),
  };
}

/** Collected against expected for a year, up to the current month, for the members who pay. */
export function duesCollected(s: GivingState, plan: DuesPlan, memberIds: string[], year: string, today: string) {
  const now = today.slice(0, 7);
  let expected = 0;
  let collected = 0;
  for (const id of memberIds)
    for (const m of duesMonths(s, id, plan, year)) {
      if (m.month > now || m.state === 'Not required') continue;
      expected += m.rate;
      collected += Math.min(m.rate, m.paid);
    }
  return { expected, collected };
}

/* ---------------- statements and reconciliation ---------------- */

/** A statement line nobody logged, left as unidentified money (it stays in the books as it is). */
export function leaveUnidentified(s: GivingState, key: string, branchId: LedgerId, a: Actor, at: string, note?: string): Result<object> {
  if (!isFinance(a) || !inScope(a, branchId)) return no('Only finance for this branch can do this.', 'not-allowed');
  if (s.statementNotes[key]) return no('This line has already been dealt with.');
  return { ok: true, state: audit({ ...s, statementNotes: { ...s.statementNotes, [key]: { status: 'unidentified', by: a.name, at, note: note?.trim() || undefined } } }, a.name, 'Left unidentified', key, at) };
}

/**
 * A statement line nobody logged, linked to the member it came from: it is recorded for them (income and
 * ledger, linked) exactly like Add a payment, and the line is marked so it is never added twice.
 */
export function linkLine(s: GivingState, key: string, input: Omit<LogInput, 'clientKey' | 'sure' | 'proof'>, a: Actor, ctx: Ctx, at: string): Result<{ income: Income[] }> {
  if (s.statementNotes[key]) return no('This line has already been dealt with.');
  const r = addForMember(s, input, a, ctx, at);
  if (!r.ok) return r;
  return { ...r, state: audit({ ...r.state, statementNotes: { ...r.state.statementNotes, [key]: { status: 'linked', by: a.name, at, memberId: input.memberId } } }, a.name, 'Linked statement line', key, at, undefined, input.memberId) };
}

/** A member statement: confirmed lines only (corrections included), by type, for a date range. Waiting payments are left out. */
export function statementOf(s: GivingState, memberId: string, from: string, to: string) {
  const lines = ledgerOf(s, memberId)
    .filter((l) => l.datePaid >= from && l.datePaid <= to)
    .sort((x, y) => x.datePaid.localeCompare(y.datePaid));
  const by = (p: Purpose) => lines.filter((l) => l.purpose === p);
  const groups = (['tithe', 'welfare', 'pledge'] as Purpose[]).map((purpose) => ({ purpose, lines: by(purpose), total: sum(by(purpose)) })).filter((g) => g.lines.length);
  return { groups, total: sum(lines) };
}

/** Every statement download is recorded: the member's own, or finance for them. */
export function recordStatement(s: GivingState, memberId: string, from: string, to: string, a: Actor, ctx: Pick<Ctx, 'memberBranch'>, at: string): Result<object> {
  const own = a.role === 'member' && a.personId === memberId;
  if (!own && !canSeeMember(a, memberId, ctx as Ctx)) return no('You cannot download this statement.', 'not-allowed');
  return { ok: true, state: audit(s, a.name, 'Downloaded statement', memberId, at, undefined, `${from} to ${to}`) };
}
