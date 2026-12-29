import { ACCOUNTS, AccountKind, FinanceEntry, StatementLine, sampleStatement } from '../data/financeData';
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
  const month = sub.datePaid.slice(0, 7);
  const key = `${account.id}|${month}|${entries.length}`;
  if (!cache.has(key)) cache.set(key, sampleStatement(account, month, entries));
  const arrived = s.submissions
    .filter((x) => isLive(x) && x.branchId === sub.branchId && KIND[x.method] === kind && x.datePaid.startsWith(month) && x.reference && !NOT_ON_STATEMENT.has(normRef(x.reference)))
    .map((x): StatementLine => ({ id: `st-${x.id}`, date: x.datePaid, description: `Credit ${x.senderName ?? x.memberName}`.slice(0, 40), reference: x.reference!, amount: x.total }));
  return [...cache.get(key)!, ...arrived];
}

/** Exact: same amount and reference (safe to confirm in a batch). Possible: same amount within a few days. */
export function statementMatches(sub: PaymentSubmission, lines: StatementLine[]) {
  const ref = sub.reference ? normRef(sub.reference) : '';
  const exact = lines.filter((l) => l.amount === sub.total && !!ref && normRef(l.reference) === ref);
  const near = lines.filter((l) => !exact.includes(l) && l.amount === sub.total && Math.abs(Date.parse(l.date) - Date.parse(sub.datePaid)) <= FLAG_DAYS * 86400000);
  return { exact, near };
}
