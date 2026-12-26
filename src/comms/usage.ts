import { BRANCH_IDS, scopeName } from '../settings/branches';
import { BranchId } from '../settings/types';
import type { CommsLog } from './service';

/**
 * History > Usage and cost: SMS and email by branch and month.
 * Test mode sends cost nothing; they are counted apart so the bill is never overstated.
 * SERVER: summed from deliveries; the Mnotify invoice is the final word.
 */

export interface UsageRow {
  month: string;
  branchId: BranchId | 'church';
  smsSent: number;
  smsFailed: number;
  credits: number;
  emails: number;
  emailFailed: number;
  costGhs: number;
  test: boolean;
  sample?: boolean;
}

export const branchName = (b: UsageRow['branchId']) => (b === 'church' ? 'Church wide' : scopeName(b));
export const monthLabel = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Earlier months, before the new service, from the Mnotify statements. Sample data. */
export function sampleHistory(rate: number): UsageRow[] {
  const out: UsageRow[] = [];
  const months = ['2026-09', '2026-10', '2026-11'];
  BRANCH_IDS.forEach((b, i) => {
    months.forEach((m, j) => {
      const sms = 180 + ((i * 97 + j * 53) % 420) + (b === 'ahodwo' ? 600 : 0);
      const credits = Math.round(sms * 1.3);
      out.push({ month: m, branchId: b, smsSent: sms, smsFailed: Math.round(sms * 0.03), credits, emails: 40 + ((i * 31 + j * 17) % 160), emailFailed: (i + j) % 4, costGhs: Math.round(credits * rate * 100) / 100, test: false, sample: true });
    });
  });
  return out;
}

export function usageFromLog(log: CommsLog): UsageRow[] {
  const rows = new Map<string, UsageRow>();
  const byCampaign = new Map(log.campaigns.map((c) => [c.id, c]));
  for (const c of log.campaigns) {
    if (c.status === 'Rejected' || c.status === 'Cancelled') continue;
    const key = `${c.createdAt.slice(0, 7)}|${c.branchId ?? 'church'}|${c.test}`;
    if (!rows.has(key)) rows.set(key, { month: c.createdAt.slice(0, 7), branchId: c.branchId ?? 'church', smsSent: 0, smsFailed: 0, credits: 0, emails: 0, emailFailed: 0, costGhs: 0, test: c.test });
  }
  for (const d of log.deliveries) {
    const c = byCampaign.get(d.campaignId);
    if (!c || c.status === 'Rejected' || c.status === 'Cancelled') continue;
    const r = rows.get(`${c.createdAt.slice(0, 7)}|${c.branchId ?? 'church'}|${c.test}`)!;
    if (d.channel === 'sms') {
      if (d.status === 'Failed') r.smsFailed++;
      else if (d.status === 'Sent' || d.status === 'Delivered') {
        r.smsSent++;
        r.credits += d.parts ?? 1;
      }
    }
    if (d.channel === 'email') {
      if (d.status === 'Failed') r.emailFailed++;
      else if (d.status === 'Sent' || d.status === 'Delivered') r.emails++;
    }
  }
  return [...rows.values()];
}

/** Cost only for what actually went out, at the SMS rate; email is in the plan. */
export const withCost = (rows: UsageRow[], rate: number) => rows.map((r) => (r.sample ? r : { ...r, costGhs: Math.round(r.credits * rate * 100) / 100 }));

export interface MonthTotal {
  month: string;
  smsSent: number;
  credits: number;
  emails: number;
  costGhs: number;
  testCredits: number;
  testEmails: number;
  sample: boolean;
}

export function monthTotals(rows: UsageRow[]): MonthTotal[] {
  const m = new Map<string, MonthTotal>();
  for (const r of rows) {
    const t = m.get(r.month) ?? { month: r.month, smsSent: 0, credits: 0, emails: 0, costGhs: 0, testCredits: 0, testEmails: 0, sample: !!r.sample };
    if (r.test) {
      t.testCredits += r.credits;
      t.testEmails += r.emails;
    }
    else {
      t.smsSent += r.smsSent;
      t.credits += r.credits;
      t.emails += r.emails;
      t.costGhs = Math.round((t.costGhs + r.costGhs) * 100) / 100;
    }
    m.set(r.month, t);
  }
  return [...m.values()].sort((a, b) => b.month.localeCompare(a.month));
}

/** Rows a viewer may see: church-wide roles see every branch, others only their own. */
export const visibleRows = (rows: UsageRow[], branches: 'all' | BranchId[]) => (branches === 'all' ? rows : rows.filter((r) => r.branchId !== 'church' && branches.includes(r.branchId)));

/** The expense line for a month, once per month. */
export const expenseRef = (month: string) => `COMMS-${month}`;
