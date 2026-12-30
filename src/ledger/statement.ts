import { ACCOUNTS, Account, AccountKind, FinanceEntry, StatementLine, sampleStatement } from '../data/financeData';
import { FLAG_DAYS, isLive, normRef } from './rules';
import { GivingState, PayMethod, PaymentSubmission } from './types';

/** Where each way of paying settles. Cash has no statement: it is checked against the service cash count. */
const KIND: Partial<Record<PayMethod, AccountKind>> = { momo: 'MoMo wallet', card: 'POS merchant', bank: 'Bank account', link: 'Bank account' };

/**
 * Sample payments that never reached the church's account, so finance cannot trace them (Yaw's transfer).
 * SAMPLE ONLY: the real statement comes from the existing statement import (Reconcile).
 */
const NOT_ON_STATEMENT = new Set(['gcbtrf88213']);

const cache = new Map<string, StatementLine[]>();

/**
 * The account statement for the month a payment was made: the sample statement Reconcile uses, plus the money
 * members logged that did arrive. SERVER: replaced by the imported provider and bank statements.
 */
export function statementFor(sub: PaymentSubmission, entries: FinanceEntry[], s: GivingState): StatementLine[] {
  const kind = KIND[sub.method];
  const account = kind && ACCOUNTS.find((a) => a.ledgerId === sub.branchId && a.kind === kind);
  if (!kind || !account) return [];
  return accountStatement(account, sub.datePaid.slice(0, 7), entries, s);
}

/** One account's statement for a month (the same lines Reconcile imports), plus logged money that arrived. */
export function accountStatement(account: Account, month: string, entries: FinanceEntry[], s: GivingState): StatementLine[] {
  // An imported statement does not change afterwards, even when finance records the lines it shows.
  const key = `${account.id}|${month}`;
  if (!cache.has(key)) cache.set(key, sampleStatement(account, month, entries));
  const arrived = s.submissions
    .filter((x) => isLive(x) && x.branchId === account.ledgerId && KIND[x.method] === account.kind && x.datePaid.startsWith(month) && x.reference && !NOT_ON_STATEMENT.has(normRef(x.reference)))
    .map((x): StatementLine => ({ id: `st-${x.id}`, date: x.datePaid, description: `Credit ${x.senderName ?? x.memberName}`.slice(0, 40), reference: x.reference!, amount: x.total }));
  return [...cache.get(key)!, ...arrived].sort((a, b) => a.date.localeCompare(b.date));
}

/** A statement line's lasting key, for finance's decisions about it (linked to a member, or left unidentified). */
export const lineKey = (account: Account, month: string, l: StatementLine) => `${account.id}|${month}|${normRef(l.reference) || l.id}|${l.amount}`;

const words = (n: string) => new Set(n.toLowerCase().replace(/^credit\s+/, '').split(/[^a-z]+/).filter((w) => w.length > 2));
/** Do a statement narration and a logged sender share a name? */
const sameSender = (narration: string, sub: PaymentSubmission) => {
  const a = words(narration);
  return [...words(sub.senderName ?? ''), ...words(sub.memberName)].some((w) => a.has(w));
};

export type RecResult =
  | { kind: 'matched'; line: StatementLine; sub?: PaymentSubmission; income?: FinanceEntry }
  | { kind: 'possible'; line: StatementLine; sub: PaymentSubmission; why: string }
  | { kind: 'unlogged'; line: StatementLine; key: string; note?: GivingState['statementNotes'][string] }
  | { kind: 'missing'; sub: PaymentSubmission };

/**
 * B6: the month's statement against what members logged. Reference first, then amount, date and sender.
 * A possible match is only ever a suggestion: a person checks it in the payment's drawer before confirming.
 * Lines that match income finance already entered are matched to the books. Cash is not here: it is
 * checked against the service cash count.
 */
export function reconcileGiving(account: Account, month: string, entries: FinanceEntry[], s: GivingState): RecResult[] {
  const lines = accountStatement(account, month, entries, s).filter((l) => l.amount > 0);
  const subs = s.submissions.filter((x) => x.branchId === account.ledgerId && KIND[x.method] === account.kind && x.datePaid.startsWith(month) && (isLive(x) || x.status === 'Confirmed'));
  const income = entries.filter((e) => e.ledgerId === account.ledgerId && e.type === 'Income' && e.status === 'Posted' && !e.reversalOf && e.date.startsWith(month));
  const used = new Set<string>();
  const out: RecResult[] = [];
  for (const line of lines) {
    const ref = normRef(line.reference);
    const sub = ref ? subs.find((x) => !used.has(x.id) && x.reference && normRef(x.reference) === ref && x.total === line.amount) : undefined;
    if (sub) {
      used.add(sub.id);
      out.push({ kind: 'matched', line, sub });
      continue;
    }
    const inc = ref ? income.find((e) => e.reference && normRef(e.reference) === ref) : income.find((e) => e.amount === line.amount && e.date === line.date && !e.reference);
    if (inc) {
      out.push({ kind: 'matched', line, income: inc });
      continue;
    }
    const near = subs.find((x) => !used.has(x.id) && isLive(x) && x.total === line.amount && Math.abs(Date.parse(line.date) - Date.parse(x.datePaid)) <= FLAG_DAYS * 86400000);
    if (near) {
      used.add(near.id);
      out.push({ kind: 'possible', line, sub: near, why: sameSender(line.description, near) ? 'Same amount, date close and the sender’s name matches' : 'Same amount and date close; the reference differs' });
      continue;
    }
    const key = lineKey(account, month, line);
    out.push({ kind: 'unlogged', line, key, note: s.statementNotes[key] });
  }
  for (const x of subs) if (!used.has(x.id) && isLive(x)) out.push({ kind: 'missing', sub: x });
  return out;
}

export const accountFor = (method: PayMethod) => KIND[method];

/** Exact: same amount and reference (safe to confirm in a batch). Possible: same amount within a few days. */
export function statementMatches(sub: PaymentSubmission, lines: StatementLine[]) {
  const ref = sub.reference ? normRef(sub.reference) : '';
  const exact = lines.filter((l) => l.amount === sub.total && !!ref && normRef(l.reference) === ref);
  const near = lines.filter((l) => !exact.includes(l) && l.amount === sub.total && Math.abs(Date.parse(l.date) - Date.parse(sub.datePaid)) <= FLAG_DAYS * 86400000);
  return { exact, near };
}
