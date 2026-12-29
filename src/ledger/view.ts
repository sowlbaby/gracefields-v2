import { Pledge } from '../data/financeData';
import { ledgerOf, submissionsOf } from './rules';
import { GivingState, LedgerEntry, PURPOSE_WORDS, PayMethod, PaymentSubmission, Purpose, SubmissionStatus } from './types';

/** One row of a member's ledger: a confirmed line, or a payment not (or not yet) confirmed. */
export interface LedgerRow {
  id: string;
  date: string;
  purposes: Purpose[];
  method: PayMethod;
  amount: number;
  status: SubmissionStatus;
  /** Only confirmed lines count in totals. */
  counts: boolean;
  /** A negative line correcting an earlier one. */
  correction: boolean;
  line?: LedgerEntry;
  submission?: PaymentSubmission;
}

const OPEN: SubmissionStatus[] = ['Waiting', 'Need more details', 'Not confirmed', 'Cancelled'];

/** Newest first. A confirmed split shows one row per part; each part can be tapped for the whole payment. */
export function memberRows(s: GivingState, memberId: string): LedgerRow[] {
  const subs = submissionsOf(s, memberId);
  const byId = new Map(subs.map((x) => [x.id, x]));
  const reversed = new Set(s.ledger.filter((l) => l.reversalOf).map((l) => l.reversalOf));
  const rows: LedgerRow[] = ledgerOf(s, memberId).map((line) => ({
    id: line.id,
    date: line.datePaid,
    purposes: [line.purpose],
    method: line.method,
    amount: line.amount,
    status: line.reversalOf || reversed.has(line.id) ? 'Reversed' : 'Confirmed',
    counts: true,
    correction: !!line.reversalOf,
    line,
    submission: line.submissionId ? byId.get(line.submissionId) : undefined,
  }));
  for (const sub of subs)
    if (OPEN.includes(sub.status))
      rows.push({ id: sub.id, date: sub.datePaid, purposes: [...new Set(sub.items.map((i) => i.purpose))], method: sub.method, amount: sub.total, status: sub.status, counts: false, correction: false, submission: sub });
  return rows.sort((a, b) => b.date.localeCompare(a.date) || Number(a.counts) - Number(b.counts) || b.id.localeCompare(a.id));
}

export interface RowFilter {
  purpose?: Purpose;
  year?: string;
  status?: SubmissionStatus;
  method?: PayMethod;
}

export function filterRows(rows: LedgerRow[], f: RowFilter): LedgerRow[] {
  return rows.filter((r) => (!f.purpose || r.purposes.includes(f.purpose)) && (!f.year || r.date.startsWith(f.year)) && (!f.status || r.status === f.status) && (!f.method || r.method === f.method));
}

/** Grouped by the month paid, each with the total of confirmed entries only. */
export function byMonth(rows: LedgerRow[]) {
  const out: { month: string; total: number; rows: LedgerRow[] }[] = [];
  for (const r of rows) {
    const m = r.date.slice(0, 7);
    const g = out.at(-1)?.month === m ? out.at(-1)! : (out.push({ month: m, total: 0, rows: [] }), out.at(-1)!);
    g.rows.push(r);
    if (r.counts) g.total += r.amount;
  }
  return out;
}

export const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
export const monthShort = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

/** "Tithe", "Tithe + welfare + pledge", "Reversal of tithe". */
export function rowTitle(r: LedgerRow): string {
  const words = r.purposes.map((p, i) => (i === 0 ? PURPOSE_WORDS[p] : PURPOSE_WORDS[p].toLowerCase()));
  return r.correction ? `Correction: ${words[0].toLowerCase()}` : words.join(' + ');
}

/** What a part is for, in a few words: "December 2026", "Nov and Dec 2026", "Building fund". */
export function forWords(item: { purpose: Purpose; month?: string; months?: string[]; pledgeId?: string; projectId?: string }, pledges: Pledge[], campaigns: { id: string; name: string }[]): string {
  if (item.purpose === 'tithe' && item.month) return monthName(item.month);
  if (item.purpose === 'welfare' && item.months?.length) return item.months.length === 1 ? monthName(item.months[0]) : item.months.map(monthShort).join(', ');
  const pledge = item.pledgeId ? pledges.find((p) => p.id === item.pledgeId) : undefined;
  const project = campaigns.find((c) => c.id === (pledge?.campaignId ?? item.projectId));
  return project ? (item.projectId ? `${project.name} (extra)` : project.name) : '';
}

export const STATUS_TONE: Record<SubmissionStatus, 'ok' | 'wait' | 'stop' | 'info'> = {
  Waiting: 'wait',
  'Need more details': 'wait',
  Confirmed: 'ok',
  'Not confirmed': 'stop',
  Cancelled: 'info',
  Reversed: 'info',
};
