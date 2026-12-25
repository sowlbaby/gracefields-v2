import { UserRoleId } from '../../types';
import {
  CURRENT_WEEK,
  DEMO_NOW,
  DEMO_TODAY,
  FinanceEntry,
  LedgerId,
  OPENING_BALANCE,
  ReportStatus,
  Transfer,
  WeeklyReport,
  expectedRemittance,
  remittanceDue,
  reportDue,
  weekEnded,
  weekOf,
} from '../../data/financeData';
import { financeAccess, financeRole } from './financeAccess';

export const STEP_INDEX: Record<ReportStatus, number> = { Draft: 0, Returned: 0, Submitted: 1, Checked: 2, Approved: 3, Locked: 4 };
export const DONE: ReportStatus[] = ['Approved', 'Locked'];

/** The report that needs attention: the oldest one not yet approved, else this week's draft. */
export function activeReport(reports: WeeklyReport[], ledgerId: LedgerId) {
  const mine = reports.filter((r) => r.ledgerId === ledgerId).sort((a, b) => a.week - b.week);
  return mine.find((r) => !DONE.includes(r.status)) ?? mine.find((r) => r.week === CURRENT_WEEK)!;
}
export const daysLate = (r: WeeklyReport) => {
  if (r.status !== 'Draft' && r.status !== 'Returned') return 0;
  const late = Math.floor((Date.parse(DEMO_NOW) - reportDue(r.week, r.ledgerId).getTime()) / 86400000);
  return late > 0 ? late : 0;
};
export const dueLabel = (w: number) => reportDue(w).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });

export type Submission = 'Submitted' | 'Due' | 'Late' | 'Returned';
export function submissionOf(r: WeeklyReport | undefined): Submission {
  if (!r || r.status === 'Draft') return r && daysLate(r) > 0 ? 'Late' : 'Due';
  return r.status === 'Returned' ? 'Returned' : 'Submitted';
}
export const SUBMISSION_STYLE: Record<Submission, string> = {
  Submitted: 'border-[#3BA776]/30 bg-[#3BA776]/10 text-[#246E4C]',
  Due: 'border-[#F0A23B]/40 bg-[#F0A23B]/12 text-[#8A5A12]',
  Returned: 'border-[#F0A23B]/40 bg-[#F0A23B]/12 text-[#8A5A12]',
  Late: 'border-[#E5534B]/30 bg-[#E5534B]/10 text-[#B03A33]',
};

/** Plain status wording; HQ Central skips the Admin check and goes straight to the GO. */
export function statusText(r: WeeklyReport) {
  const hq = r.ledgerId === 'hq';
  switch (r.status) {
    case 'Draft':
      return hq && r.preparedBy ? 'Prepared, not submitted' : 'Not submitted';
    case 'Submitted':
      return hq ? 'Awaiting GO approval' : 'Awaiting Admin check';
    case 'Checked':
      return 'Awaiting Church Treasurer';
    case 'Returned':
      return 'Returned';
    default:
      return r.status === 'Approved' ? 'Approved' : 'Approved · locked';
  }
}

/* ---------------- money in a week ---------------- */

/** Effect of an entry on cash and bank: income in, expenses out, transfers by direction. Reversal entries carry negative amounts. */
export const cashDelta = (e: FinanceEntry) => (e.type === 'Income' ? e.amount : e.type === 'Expense' ? -e.amount : e.direction === 'in' ? e.amount : -e.amount);
/** Entries that count: posted ones, including originals later reversed in another week. */
export const counts = (e: FinanceEntry) => e.status === 'Posted';

export function weekFigures(entries: FinanceEntry[], ledgerId: LedgerId, week: number) {
  const mine = entries.filter((e) => e.ledgerId === ledgerId && counts(e));
  const inWeek = mine.filter((e) => weekOf(e.date) === week);
  const before = mine.filter((e) => weekOf(e.date) < week && weekOf(e.date) >= 41);
  const opening = OPENING_BALANCE[ledgerId] + before.reduce((a, e) => a + cashDelta(e), 0);
  const income = inWeek.filter((e) => e.type === 'Income').reduce((a, e) => a + e.amount, 0);
  const expenses = inWeek.filter((e) => e.type === 'Expense').reduce((a, e) => a + e.amount, 0);
  const transfersIn = inWeek.filter((e) => e.type === 'Transfer' && e.direction === 'in').reduce((a, e) => a + e.amount, 0);
  const transfersOut = inWeek.filter((e) => e.type === 'Transfer' && e.direction === 'out').reduce((a, e) => a + e.amount, 0);
  return { inWeek, opening, income, expenses, net: income - expenses, transfersIn, transfersOut, closing: opening + income - expenses + transfersIn - transfersOut };
}

/* ---------------- who acts next ---------------- */

export interface ReportMove {
  action: 'prepare' | 'submit' | 'forward' | 'approve';
  label: string;
  canReturn: boolean;
}

/** The action this role can take on a report now, if any. */
export function reportMove(r: WeeklyReport, roleId: UserRoleId): ReportMove | null {
  const access = financeAccess(roleId);
  const who = financeRole(roleId);
  // A running week cannot be prepared or submitted yet.
  const open = (r.status === 'Draft' || r.status === 'Returned') && weekEnded(r.week);
  if (r.ledgerId === 'hq') {
    if (open && who.isHqFinance && !r.preparedBy) return { action: 'prepare', label: 'Mark as prepared', canReturn: false };
    if (open && who.isChurchTreasurer) return { action: 'submit', label: r.status === 'Returned' ? 'Fix and resubmit' : 'Submit to the GO', canReturn: false };
    if (r.status === 'Submitted' && who.isGO) return { action: 'approve', label: 'Approve and lock', canReturn: true };
    return null;
  }
  if (open && access?.recordLedger === r.ledgerId) return { action: 'submit', label: r.status === 'Returned' ? 'Fix and resubmit' : 'Review and submit', canReturn: false };
  if (r.status === 'Submitted' && who.isHeadAdmin) return { action: 'forward', label: 'Forward to Church Treasurer', canReturn: true };
  if (r.status === 'Checked' && who.isChurchTreasurer) return { action: 'approve', label: 'Approve and lock', canReturn: true };
  return null;
}

/** Who the report is waiting on, for everyone else. */
export function waitingOn(r: WeeklyReport) {
  const hq = r.ledgerId === 'hq';
  if (!weekEnded(r.week)) return 'the week to end';
  if (r.status === 'Draft' || r.status === 'Returned') return hq ? 'Church Treasurer to submit' : 'Branch Treasurer to submit';
  if (r.status === 'Submitted') return hq ? 'General Overseer to approve' : 'Head of Admin to check';
  if (r.status === 'Checked') return 'Church Treasurer to approve';
  return '';
}

/* ---------------- remittance schedule ---------------- */

export type RemittanceStatus = 'Paid' | 'Partial' | 'Overdue' | 'Not due';
export interface RemittanceRow {
  ledgerId: LedgerId;
  month: string;
  due: string;
  expected: number;
  sent: number;
  confirmed: number;
  /** Still owed against what HQ has confirmed. */
  balance: number;
  awaitingConfirmation: boolean;
  status: RemittanceStatus;
}

export function remittanceRow(ledgerId: LedgerId, month: string, entries: FinanceEntry[], transfers: Transfer[]): RemittanceRow {
  const due = remittanceDue(month);
  const expected = expectedRemittance(ledgerId, month, entries);
  const mine = transfers.filter((t) => t.type === 'Remittance' && t.from === ledgerId && t.period === month);
  const sent = mine.reduce((a, t) => a + t.amount, 0);
  const confirmed = mine.reduce((a, t) => a + (t.confirmedAmount ?? 0), 0);
  const balance = Math.max(0, expected - confirmed);
  const awaitingConfirmation = mine.some((t) => t.status === 'Pending');
  const status: RemittanceStatus =
    expected > 0 && balance === 0 ? 'Paid' : DEMO_TODAY > due && sent < expected ? 'Overdue' : sent > 0 ? 'Partial' : DEMO_TODAY > due ? 'Overdue' : 'Not due';
  return { ledgerId, month, due, expected, sent, confirmed, balance, awaitingConfirmation, status };
}

export const REMITTANCE_STYLE: Record<RemittanceStatus, string> = {
  Paid: 'bg-[#3BA776]/12 text-[#246E4C]',
  Partial: 'bg-[#F0A23B]/15 text-[#8A5A12]',
  Overdue: 'bg-[#E5534B]/12 text-[#B03A33]',
  'Not due': 'bg-[#ECEEF2] text-[#5C636B]',
};
