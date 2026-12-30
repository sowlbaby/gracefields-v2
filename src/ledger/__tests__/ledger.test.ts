import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_CAMPAIGNS, INITIAL_ENTRIES, INITIAL_PLEDGES, Pledge } from '../../data/financeData';
import {
  Ctx,
  Result,
  addForMember,
  canSeeMember,
  changeRate,
  confirm,
  decideReversal,
  duesMonths,
  linkToIncome,
  logPayment,
  LogInput,
  matchesFor,
  mergeMembers,
  openLedger,
  pledgePaid,
  possibleDuplicates,
  proofLink,
  recordFromIncome,
  requestReversal,
  tithePaid,
  totals,
  ledgerOf,
} from '../rules';
import { SAMPLE_ACTORS, SAMPLE_DUES_PLAN, sampleGiving } from '../samples';
import { Actor, GivingState, Income, PURPOSE_CATEGORY } from '../types';

const TODAY = '2026-12-23';
const AT = '2026-12-23T10:00:00.000Z';
const { treasurer, hq, go } = SAMPLE_ACTORS;
const KOFI: Actor = { name: 'Kofi Agyemang', personId: 'p-5', role: 'member' };
const ABENA: Actor = { name: 'Abena Owusu', personId: 'pm-abena', role: 'member' };
const B1_TREASURER: Actor = { name: 'Mrs. Gifty Amponsah', personId: 'pt-gifty', role: 'branch-treasurer', branchId: 'branch-1' };
const BRANCH: Record<string, 'ahodwo' | 'branch-1'> = { 'pm-b1': 'branch-1', 'pt-kofi-owusu': 'ahodwo' };

const ok = <T,>(r: Result<T>) => {
  assert.ok(r.ok, r.ok ? '' : r.why);
  return r as Extract<Result<T>, { ok: true }>;
};

/** A fresh world: the samples, Finance's income and a context that follows it. */
function world() {
  const seed = sampleGiving(INITIAL_ENTRIES, INITIAL_PLEDGES, INITIAL_CAMPAIGNS);
  const w = { state: seed.state, income: [...INITIAL_ENTRIES, ...seed.income] as Income[], pledges: INITIAL_PLEDGES as Pledge[] };
  const ctx = (): Ctx => ({ today: TODAY, pledges: w.pledges, campaigns: INITIAL_CAMPAIGNS, income: w.income, isLocked: (_l, d) => d < '2026-12-14', memberBranch: (id) => BRANCH[id] ?? 'ahodwo' });
  const apply = (r: { state: GivingState; income?: Income[]; reversedIncome?: { id: string; reversedBy: string } }) => {
    w.state = r.state;
    if (r.income) w.income = [...r.income, ...w.income];
    if (r.reversedIncome) w.income = w.income.map((e) => (e.id === r.reversedIncome!.id ? { ...e, reversedBy: r.reversedIncome!.reversedBy } : e));
  };
  return { w, ctx, apply };
}

/** Finance's view: posted income in a category for one giver (what reports add up). */
const booked = (income: Income[], giverId: string, category: string) => income.filter((e) => e.giverId === giverId && e.category === category && e.status === 'Posted').reduce((a, e) => a + e.amount, 0);
const branchIncome = (income: Income[]) => income.filter((e) => e.ledgerId === 'ahodwo' && e.type === 'Income' && e.status === 'Posted').reduce((a, e) => a + e.amount, 0);

const tithe = (over: Partial<LogInput> = {}): LogInput => ({ clientKey: 'k-1', memberId: 'pm-abena', memberName: 'Abena Owusu', branchId: 'ahodwo', method: 'momo', datePaid: '2026-12-22', reference: 'MP261222.1010.Z90001', total: 25000, items: [{ purpose: 'tithe', amount: 25000, month: '2026-12' }], ...over });

describe('member giving ledger', () => {
  it('1. a logged payment shows as Waiting and changes no total', () => {
    const { w, ctx, apply } = world();
    const before = { t: totals(w.state, 'pm-abena', '2026'), books: branchIncome(w.income), lines: ledgerOf(w.state, 'pm-abena').length };
    const r = ok(logPayment(w.state, tithe(), ABENA, ctx(), AT));
    apply(r);
    assert.equal(r.submission.status, 'Waiting');
    assert.deepEqual(totals(w.state, 'pm-abena', '2026'), before.t);
    assert.equal(branchIncome(w.income), before.books);
    assert.equal(ledgerOf(w.state, 'pm-abena').length, before.lines);
  });

  it('2. confirming updates the ledger, branch income and pledge progress once', () => {
    const { w, ctx, apply } = world();
    const pledge = w.pledges.find((p) => p.id === 'pl-member-abena')!;
    const paid = pledgePaid(w.state, pledge);
    const books = branchIncome(w.income);
    const r = ok(logPayment(w.state, tithe({ total: 10000, items: [{ purpose: 'pledge', amount: 10000, pledgeId: pledge.id }] }), ABENA, ctx(), AT));
    apply(r);
    const done = ok(confirm(w.state, r.submission.id, treasurer, ctx(), AT));
    apply(done);
    assert.equal(pledgePaid(w.state, pledge), paid + 10000);
    assert.equal(branchIncome(w.income), books + 10000);
    assert.equal(done.income.length, 1);
    assert.equal(w.state.ledger.filter((l) => l.submissionId === r.submission.id).length, 1);
    assert.equal(confirm(w.state, r.submission.id, treasurer, ctx(), AT).ok, false, 'a second confirm does nothing');
    assert.equal(branchIncome(w.income), books + 10000);
  });

  it('3. a GHS 500 split posts three correct ledger lines and GHS 500 of income', () => {
    const { w, ctx, apply } = world();
    const kofi = w.state.submissions.find((x) => x.clientKey === 'seed-kofi')!;
    assert.equal(kofi.status, 'Waiting');
    const books = branchIncome(w.income);
    const done = ok(confirm(w.state, kofi.id, treasurer, ctx(), AT));
    apply(done);
    const lines = w.state.ledger.filter((l) => l.submissionId === kofi.id);
    assert.deepEqual(lines.map((l) => [l.purpose, l.amount]).sort(), [['pledge', 15000], ['tithe', 30000], ['welfare', 5000]]);
    assert.equal(done.income.reduce((a, e) => a + e.amount, 0), 50000);
    assert.deepEqual(done.income.map((e) => e.category).sort(), ['Pledges', 'Tithes', 'Welfare income']);
    assert.equal(branchIncome(w.income), books + 50000);
    // Each line links to its own income record and back.
    for (const l of lines) assert.equal(done.income.filter((e) => e.id === l.incomeId).length, 1);
  });

  it('split parts must add up to the total; the date cannot be in the future; never a PIN', () => {
    const { w, ctx } = world();
    assert.match((logPayment(w.state, tithe({ total: 30000 }), ABENA, ctx(), AT) as { why: string }).why, /add up/);
    assert.match((logPayment(w.state, tithe({ datePaid: '2026-12-24' }), ABENA, ctx(), AT) as { why: string }).why, /future/);
    assert.match((logPayment(w.state, tithe({ reference: ' ' }), ABENA, ctx(), AT) as { why: string }).why, /reference/);
    assert.equal(logPayment(w.state, tithe({ items: [{ purpose: 'pledge', amount: 25000, pledgeId: 'pl-member-kofi' }] }), ABENA, ctx(), AT).ok, false, 'only your own pledges');
  });

  it('4. the same reference cannot be logged twice, ignoring spaces and capitals, and never says who', () => {
    const { w, ctx, apply } = world();
    apply(ok(logPayment(w.state, tithe(), ABENA, ctx(), AT)));
    const again = logPayment(w.state, tithe({ clientKey: 'k-2', memberId: 'p-5', memberName: 'Kofi Agyemang', reference: 'mp261222.1010.z90001 ' }), KOFI, ctx(), AT);
    assert.equal(again.ok, false);
    assert.equal(!again.ok && again.code, 'duplicate-ref');
    assert.doesNotMatch(!again.ok ? again.why : '', /abena|owusu/i);
    assert.equal(logPayment(w.state, tithe({ clientKey: 'k-4', memberId: 'p-5', memberName: 'Kofi Agyemang', reference: 'MP 261222 1010 Z90001' }), KOFI, ctx(), AT).ok, false, 'dots left out');
    // A reference the treasurer already recorded counts too.
    const kofiOld = w.income.find((e) => e.giverId === 'p-5' && e.reference && e.method === 'MoMo')!;
    assert.equal(logPayment(w.state, tithe({ clientKey: 'k-3', reference: kofiOld.reference }), ABENA, ctx(), AT).ok, false);
  });

  it('warns about the same member, amount and date, and lets the member go on once checked', () => {
    const { w, ctx, apply } = world();
    apply(ok(logPayment(w.state, tithe({ method: 'cash', reference: undefined }), ABENA, ctx(), AT)));
    const warn = logPayment(w.state, tithe({ clientKey: 'k-2', method: 'cash', reference: undefined }), ABENA, ctx(), AT);
    assert.equal(!warn.ok && warn.code, 'maybe-duplicate');
    assert.ok(logPayment(w.state, tithe({ clientKey: 'k-2', method: 'cash', reference: undefined, sure: true }), ABENA, ctx(), AT).ok);
  });

  it('5. a tithe entered by the treasurer and logged by the member is counted once', () => {
    const { w, ctx, apply } = world();
    const efua = w.state.submissions.find((x) => x.clientKey === 'seed-efua')!;
    assert.ok(possibleDuplicates(w.state, ctx()).some((x) => x.id === efua.id), 'shown as a possible duplicate');
    const match = matchesFor(w.state, efua, ctx());
    assert.equal(match.length, 1);
    const before = { lines: ledgerOf(w.state, 'pm-efua').length, books: booked(w.income, 'pm-efua', 'Tithes') };
    apply(ok(linkToIncome(w.state, efua.id, match[0].id, treasurer, ctx(), AT)));
    assert.equal(w.state.submissions.find((x) => x.id === efua.id)!.status, 'Confirmed');
    assert.equal(ledgerOf(w.state, 'pm-efua').length, before.lines);
    assert.equal(booked(w.income, 'pm-efua', 'Tithes'), before.books);
    assert.equal(totals(w.state, 'pm-efua', '2026').tithe, 15000);
    // The same income can never be linked or posted again.
    assert.equal(ok(recordFromIncome(w.state, match[0], treasurer, AT)).state.ledger.length, w.state.ledger.length);
  });

  it('anonymous giving never reaches a member ledger', () => {
    const { w } = world();
    const anon = w.income.find((e) => e.anonymous && e.category === 'Tithes');
    if (anon) assert.equal(ok(recordFromIncome(w.state, { ...anon, giverId: 'pm-abena' }, treasurer, AT)).state.ledger.length, w.state.ledger.length);
    assert.ok(!w.state.ledger.some((l) => w.income.find((e) => e.id === l.incomeId)?.anonymous));
  });

  it('6. a treasurer cannot confirm their own payment', () => {
    const { w, ctx, apply } = world();
    const self: Actor = { ...treasurer, role: 'member' };
    const r = ok(logPayment(w.state, tithe({ memberId: 'pt-kofi-owusu', memberName: 'Kofi Owusu' }), self, ctx(), AT));
    apply(r);
    const refused = confirm(w.state, r.submission.id, treasurer, ctx(), AT);
    assert.equal(refused.ok, false);
    assert.match(!refused.ok ? refused.why : '', /own name/);
    assert.equal(addForMember(w.state, { ...tithe({ memberId: 'pt-kofi-owusu', memberName: 'Kofi Owusu', reference: 'X1' }) }, treasurer, ctx(), AT).ok, false);
    assert.ok(confirm(w.state, r.submission.id, hq, ctx(), AT).ok, 'someone else can');
  });

  it('7. a treasurer cannot open another branch\'s ledgers or confirm its payments', () => {
    const { w, ctx } = world();
    assert.equal(openLedger(w.state, B1_TREASURER, 'pm-abena', ctx(), AT).ok, false);
    assert.equal(canSeeMember(B1_TREASURER, 'pm-b1', ctx()), true);
    const kofi = w.state.submissions.find((x) => x.clientKey === 'seed-kofi')!;
    assert.equal(confirm(w.state, kofi.id, B1_TREASURER, ctx(), AT).ok, false);
    // Opening a ledger in your branch is recorded.
    const opened = ok(openLedger(w.state, treasurer, 'pm-abena', ctx(), AT));
    assert.equal(opened.state.audit[0].action, 'Opened ledger');
    assert.equal(openLedger(w.state, { name: 'Rev. Pastor', role: 'pastor' }, 'pm-abena', ctx(), AT).ok, false, 'pastors see totals only');
  });

  it("8. a member cannot open another member's ledger, statement or screenshot", () => {
    const { w, ctx, apply } = world();
    const r = ok(logPayment(w.state, tithe({ proof: { id: 'pf-1', name: 'momo.png', kind: 'png', sizeKb: 300 } }), ABENA, ctx(), AT));
    apply(r);
    assert.equal(openLedger(w.state, KOFI, 'pm-abena', ctx(), AT).ok, false);
    assert.equal(canSeeMember(KOFI, 'pm-abena', ctx()), false);
    assert.equal(proofLink(w.state, KOFI, r.submission.id, ctx(), AT).ok, false);
    const link = ok(proofLink(w.state, ABENA, r.submission.id, ctx(), AT));
    assert.ok(Date.parse(link.expires) - Date.parse(AT) <= 5 * 60000, 'short lived');
    assert.equal(logPayment(w.state, tithe({ clientKey: 'k-9', reference: 'R9', proof: { id: 'pf-2', name: 'x.gif', kind: 'gif' as 'png', sizeKb: 10 } }), ABENA, ctx(), AT).ok, false);
    assert.equal(logPayment(w.state, tithe({ clientKey: 'k-9', reference: 'R9', proof: { id: 'pf-2', name: 'x.pdf', kind: 'pdf', sizeKb: 6000 } }), ABENA, ctx(), AT).ok, false);
  });

  it('9. a reversal needs a second person, corrects every total and keeps the history', () => {
    const { w, ctx, apply } = world();
    // The sample: GHS 200 reversed, GHS 150 posted. Ledger and books agree on GHS 150.
    assert.equal(totals(w.state, 'pm-ama', '2026').tithe, 15000);
    assert.equal(booked(w.income, 'pm-ama', 'Tithes'), 15000);
    assert.equal(ledgerOf(w.state, 'pm-ama').length, 3, 'original, reversal and correct entry all kept');
    assert.equal(w.state.submissions.find((x) => x.clientKey === 'seed-ama')!.history.at(-1)!.action, 'Corrected');

    const line = ledgerOf(w.state, 'pm-abena').find((l) => l.purpose === 'tithe' && l.source === 'portal')!;
    const asked = ok(requestReversal(w.state, line.id, 'Logged twice', treasurer, AT));
    apply(asked);
    assert.equal(totals(w.state, 'pm-abena', '2026').tithe, 90000, 'nothing changes while waiting');
    assert.equal(decideReversal(w.state, asked.reversal.id, true, treasurer, ctx(), AT).ok, false, 'a branch treasurer cannot approve');
    assert.equal(decideReversal(w.state, asked.reversal.id, true, { ...hq, name: treasurer.name }, ctx(), AT).ok, false, 'not your own request');
    const books = booked(w.income, 'pm-abena', 'Tithes');
    apply(ok(decideReversal(w.state, asked.reversal.id, true, go, ctx(), AT)));
    assert.equal(totals(w.state, 'pm-abena', '2026').tithe, 60000);
    assert.equal(booked(w.income, 'pm-abena', 'Tithes'), books - 30000);
    assert.ok(w.state.ledger.some((l) => l.id === line.id), 'the original line is still there');
    assert.equal(w.state.audit[0].action, 'Reversal approved');
    const negative = w.income.find((e) => e.reversalOf === line.incomeId)!;
    assert.equal(negative.date, TODAY, 'posted in the open period');
  });

  it('10. a welfare rate change does not alter past months', () => {
    const { w } = world();
    const plan = w.state.duesPlans.find((p) => p.id === SAMPLE_DUES_PLAN)!;
    const before = duesMonths(w.state, 'pm-abena', plan, '2026');
    assert.deepEqual(before.filter((m) => m.state === 'Paid').map((m) => m.month), ['2026-10', '2026-11', '2026-12']);
    assert.deepEqual(before.filter((m) => m.month < '2026-10').map((m) => m.state), Array(9).fill('Not required'));
    assert.equal(changeRate(w.state, SAMPLE_DUES_PLAN, '2026-11', 4000, hq, AT, TODAY).ok, false, 'cannot start in the past');
    const changed = ok(changeRate(w.state, SAMPLE_DUES_PLAN, '2027-02', 4000, hq, AT, TODAY));
    const after = changed.state.duesPlans.find((p) => p.id === SAMPLE_DUES_PLAN)!;
    assert.deepEqual(duesMonths(changed.state, 'pm-abena', after, '2026'), before);
    assert.deepEqual(duesMonths(changed.state, 'pm-abena', after, '2027').slice(0, 3).map((m) => m.rate), [3000, 4000, 4000]);
    // Kofi's waiting welfare shows as Waiting, never as Paid.
    assert.equal(duesMonths(w.state, 'p-5', plan, '2026').find((m) => m.month === '2026-12')!.state, 'Waiting');
  });

  it('11. an offline log sent twice creates one payment', () => {
    const { w, ctx, apply } = world();
    const first = ok(logPayment(w.state, tithe({ clientKey: 'draft-abc' }), ABENA, ctx(), AT));
    apply(first);
    const second = ok(logPayment(w.state, tithe({ clientKey: 'draft-abc' }), ABENA, ctx(), '2026-12-23T10:05:00.000Z'));
    assert.ok(second.again);
    assert.equal(second.submission.id, first.submission.id);
    assert.equal(w.state.submissions.filter((x) => x.clientKey === 'draft-abc').length, 1);
  });

  it('12. ledger, project and finance totals agree', () => {
    const { w, ctx, apply } = world();
    apply(ok(confirm(w.state, w.state.submissions.find((x) => x.clientKey === 'seed-kofi')!.id, treasurer, ctx(), AT)));
    const members = [...new Set(w.state.ledger.map((l) => l.memberId))];
    for (const m of members)
      for (const p of ['tithe', 'welfare', 'pledge'] as const) {
        const ledger = ledgerOf(w.state, m).filter((l) => l.purpose === p).reduce((a, l) => a + l.amount, 0);
        assert.equal(ledger, booked(w.income, m, PURPOSE_CATEGORY[p]), `${m} ${p}`);
      }
    // Every ledger line points at exactly one income record, and no income is in two lines.
    const ids = w.state.ledger.map((l) => l.incomeId);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.ok(w.income.some((e) => e.id === id));
    // Pledge progress from the ledger matches Finance's pledge income.
    const kofi = w.pledges.find((p) => p.id === 'pl-member-kofi')!;
    assert.equal(pledgePaid(w.state, kofi) - kofi.paidBefore, w.income.filter((e) => e.pledgeId === kofi.id && e.status === 'Posted').reduce((a, e) => a + e.amount, 0));
  });

  it('the samples cover every case the brief asks for', () => {
    const { w, ctx } = world();
    const status = (k: string) => w.state.submissions.find((x) => x.clientKey === k)!.status;
    assert.equal(status('seed-kofi'), 'Waiting');
    assert.equal(status('seed-yaw'), 'Need more details');
    assert.equal(status('seed-efua'), 'Waiting');
    assert.ok(possibleDuplicates(w.state, ctx()).length >= 1);
    const kwame = w.pledges.find((p) => p.id === 'pl-member-kwame')!;
    assert.equal(pledgePaid(w.state, kwame), 80000, 'part paid');
    assert.equal(w.state.projects['camp-ahodwo-children'].treasury, 'ahodwo');
    assert.equal(w.state.projects['camp-building'].branches, 'all');
    assert.equal(tithePaid(w.state, 'pm-abena', '2026-12'), true);
    assert.equal(typeof tithePaid(w.state, 'pm-abena', '2026-12'), 'boolean', 'activity rules get yes or no only');
    assert.equal(w.state.reversals.filter((r) => r.status === 'Approved').length, 1);
  });

  it('a late confirmation posts to the open period and keeps the real date paid', () => {
    const { w, ctx, apply } = world();
    const r = ok(logPayment(w.state, tithe({ datePaid: '2026-12-01', reference: 'MP261201.0800.Z1' }), ABENA, ctx(), AT));
    apply(r);
    const done = ok(confirm(w.state, r.submission.id, treasurer, ctx(), AT));
    assert.equal(done.income[0].date, TODAY);
    assert.match(done.income[0].note ?? '', /Paid 2026-12-01/);
    assert.equal(done.state.ledger.find((l) => l.submissionId === r.submission.id)!.datePaid, '2026-12-01');
  });

  it('paying more than pledged asks finance to choose', () => {
    const { w, ctx, apply } = world();
    const r = ok(logPayment(w.state, tithe({ total: 60000, items: [{ purpose: 'pledge', amount: 60000, pledgeId: 'pl-member-abena' }] }), ABENA, ctx(), AT));
    apply(r);
    const asked = confirm(w.state, r.submission.id, treasurer, ctx(), AT);
    assert.equal(!asked.ok && asked.code, 'over-pledge');
    const extra = ok(confirm(w.state, r.submission.id, treasurer, ctx(), AT, { overPledge: 'extra' }));
    const lines = extra.state.ledger.filter((l) => l.submissionId === r.submission.id);
    assert.deepEqual(lines.map((l) => [l.pledgeId ?? l.projectId, l.amount]).sort(), [['camp-anniversary', 30000], ['pl-member-abena', 30000]]);
  });

  it('merged member records join ledgers without losing or doubling a line', () => {
    const { w, ctx, apply } = world();
    const both = ledgerOf(w.state, 'pm-yaw').length + ledgerOf(w.state, 'pm-efua').length;
    apply(ok(mergeMembers(w.state, 'pm-efua', 'pm-yaw', hq, AT)));
    assert.equal(ledgerOf(w.state, 'pm-efua').length, both);
    assert.equal(ledgerOf(w.state, 'pm-yaw').length, both, 'the old id finds the same ledger');
    assert.ok(ctx());
  });

  it('ledger lines are only ever added', () => {
    const { w, ctx, apply } = world();
    const snapshot = JSON.stringify(w.state.ledger);
    apply(ok(confirm(w.state, w.state.submissions.find((x) => x.clientKey === 'seed-kofi')!.id, treasurer, ctx(), AT)));
    assert.ok(JSON.stringify(w.state.ledger).endsWith(snapshot.slice(1)), 'old lines unchanged, new ones in front');
  });
});

describe('member ledger rows', () => {
  it('waiting payments show with their status and never add to a month total', async () => {
    const { memberRows, byMonth } = await import('../view');
    const { w } = world();
    const rows = memberRows(w.state, 'p-5');
    const kofi = rows.find((r) => r.submission?.clientKey === 'seed-kofi')!;
    assert.equal(kofi.status, 'Waiting');
    assert.deepEqual(kofi.purposes, ['tithe', 'welfare', 'pledge']);
    const dec = byMonth(rows).find((m) => m.month === '2026-12')!;
    assert.equal(dec.total, dec.rows.filter((r) => r.counts).reduce((a, r) => a + r.amount, 0));
    assert.ok(dec.rows.some((r) => !r.counts));
  });

  it('a reversal shows the original as Reversed and the correction line, and the month nets to the right total', async () => {
    const { memberRows, byMonth } = await import('../view');
    const { w } = world();
    const rows = memberRows(w.state, 'pm-ama');
    assert.deepEqual(rows.map((r) => [r.status, r.amount]).sort(), [['Confirmed', 15000], ['Reversed', -20000], ['Reversed', 20000]]);
    assert.equal(byMonth(rows).reduce((a, m) => a + m.total, 0), 15000);
  });

  it("a member's tithe entered by a treasurer shows in their ledger", async () => {
    const { memberRows } = await import('../view');
    const { w } = world();
    assert.ok(memberRows(w.state, 'pm-efua').some((r) => r.line?.source === 'treasurer' && r.status === 'Confirmed'));
  });
});

describe('finance: payments to confirm and member ledgers', () => {
  it('desktop roles: the branch treasurer works on their branch, the Church Treasurer on all; others see totals only', async () => {
    const { ledgerActor } = await import('../actors');
    assert.deepEqual(ledgerActor('treasurer', 'Mr. Kofi Owusu'), { name: 'Mr. Kofi Owusu', personId: 'pt-kofi-owusu', role: 'branch-treasurer', branchId: 'ahodwo' });
    assert.equal(ledgerActor('church-treasurer', 'Mr. Kwame Adjei').role, 'hq-finance');
    for (const r of ['hq-finance', 'pastor', 'leadership', 'admin', 'counter', 'assimilation'] as const) assert.ok(!['branch-treasurer', 'hq-finance'].includes(ledgerActor(r, 'Someone').role), r);
  });

  it('7. a treasurer cannot open another branch’s member ledger by its address', async () => {
    const { ledgerActor } = await import('../actors');
    const { w, ctx } = world();
    const b1 = ledgerActor('treasurer', 'Mr. Kofi Owusu');
    const other = { ...ctx(), memberBranch: () => 'branch-1' as const };
    assert.equal(openLedger(w.state, b1, 'pm-b1', other, AT).ok, false);
    assert.equal(canSeeMember(b1, 'pm-b1', other), false);
  });

  it('nobody confirms a payment in their own name, matched by name when the record is not known', async () => {
    const { isOwn } = await import('../rules');
    const { w } = world();
    assert.ok(isOwn(w.state, { name: 'Mr. Kofi Owusu', role: 'branch-treasurer', branchId: 'ahodwo' }, 'p-999', 'Kofi Owusu'));
    assert.ok(!isOwn(w.state, { name: 'Mr. Kofi Owusu', role: 'branch-treasurer', branchId: 'ahodwo' }, 'p-5', 'Kofi Agyemang'));
  });

  it('statement matching: Kofi’s split is on the MoMo statement exactly; Yaw’s transfer is not there', async () => {
    const { statementFor, statementMatches } = await import('../statement');
    const { w } = world();
    const kofi = w.state.submissions.find((x) => x.clientKey === 'seed-kofi')!;
    const yaw = w.state.submissions.find((x) => x.clientKey === 'seed-yaw')!;
    assert.equal(statementMatches(kofi, statementFor(kofi, w.income, w.state)).exact.length, 1);
    assert.equal(statementMatches(yaw, statementFor(yaw, w.income, w.state)).exact.length, 0);
    const efua = w.state.submissions.find((x) => x.clientKey === 'seed-efua')!;
    assert.deepEqual(statementFor(efua, w.income, w.state), [], 'cash has no statement');
  });

  it('a tithe the treasurer is about to enter shows the member’s waiting log, and confirming it counts once', async () => {
    const { waitingLike } = await import('../rules');
    const { w, ctx, apply } = world();
    const r = ok(logPayment(w.state, tithe({ method: 'cash', reference: undefined, total: 20000, items: [{ purpose: 'tithe', amount: 20000, month: '2026-12' }] }), ABENA, ctx(), AT));
    apply(r);
    const like = waitingLike(w.state, { memberId: 'pm-abena', amount: 20000, date: '2026-12-22' });
    assert.deepEqual(like.map((x) => x.id), [r.submission.id]);
    const books = booked(w.income, 'pm-abena', 'Tithes');
    apply(ok(confirm(w.state, r.submission.id, treasurer, ctx(), AT)));
    assert.equal(booked(w.income, 'pm-abena', 'Tithes'), books + 20000);
    assert.equal(waitingLike(w.state, { memberId: 'pm-abena', amount: 20000, date: '2026-12-22' }).length, 0);
  });

  it('every finance reversal is a request a second person approves, in an open week too', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/context/FinanceContext.tsx', 'utf8');
    const body = src.slice(src.indexOf('const reverseEntry = useCallback'), src.indexOf('const decideReversal = useCallback'));
    assert.doesNotMatch(body, /return 'reversed'/);
    assert.match(body, /status: 'Pending'/);
    assert.match(src.slice(src.indexOf('const decideReversal = useCallback')), /You cannot approve your own request/);
  });
});

describe('pledge projects and member pledges', () => {
  const ADMIN: Actor = { name: 'Mrs. Akosua Boateng', role: 'admin' };
  const pledgeInput = (over = {}) => ({ campaignId: 'camp-building', memberId: 'pm-yaw', memberName: 'Yaw Mensah', amount: 120000, schedule: 'monthly' as const, start: '2027-01-01', reminders: true, ...over });

  it('a member pledges to an open project; it joins Finance’s pledges with a schedule and no money yet', async () => {
    const { makePledge, pledgeStanding, projectTotals } = await import('../rules');
    const { w, ctx, apply } = world();
    const camp = INITIAL_CAMPAIGNS.find((c) => c.id === 'camp-building')!;
    const before = projectTotals(w.state, camp, { pledges: w.pledges });
    const r = ok(makePledge(w.state, pledgeInput(), { name: 'Yaw Mensah', personId: 'pm-yaw', role: 'member' }, ctx(), AT));
    apply(r);
    w.pledges = [...w.pledges, r.pledge];
    const s = pledgeStanding(w.state, r.pledge, TODAY);
    assert.equal(s.left, 120000);
    assert.equal(s.schedule.length, 6, 'January to June 2027');
    assert.equal(s.schedule.reduce((a, d) => a + d.amount, 0), 120000);
    assert.deepEqual(s.next, { date: '2027-01-01', amount: 20000 });
    const after = projectTotals(w.state, camp, { pledges: w.pledges });
    assert.equal(after.pledged, before.pledged + 120000);
    assert.equal(after.received, before.received, 'a pledge is a promise: nothing received yet');
    assert.equal(makePledge(w.state, pledgeInput({ amount: 5000 }), { name: 'Yaw Mensah', personId: 'pm-yaw', role: 'member' }, ctx(), AT).ok, false, 'one pledge per project: raise it instead');
  });

  it('only open projects for the member’s branch take pledges, at or above the minimum, from today on', async () => {
    const { makePledge } = await import('../rules');
    const { w, ctx } = world();
    const yaw: Actor = { name: 'Yaw Mensah', personId: 'pm-yaw', role: 'member' };
    assert.match((makePledge(w.state, pledgeInput({ campaignId: 'camp-missions' }), yaw, ctx(), AT) as { why: string }).why, /no new pledges/);
    assert.match((makePledge(w.state, pledgeInput({ campaignId: 'camp-ahodwo-children', amount: 1000 }), yaw, ctx(), AT) as { why: string }).why, /smallest pledge/);
    const b1 = { ...ctx(), memberBranch: () => 'branch-1' as const };
    assert.match((makePledge(w.state, pledgeInput({ campaignId: 'camp-ahodwo-children' }), yaw, b1, AT) as { why: string }).why, /other branches/);
    assert.match((makePledge(w.state, pledgeInput({ start: '2026-12-01' }), yaw, ctx(), AT) as { why: string }).why, /past/);
    assert.equal(makePledge(w.state, pledgeInput(), ABENA, ctx(), AT).ok, false, 'not for someone else');
  });

  it('finance records a pledge made in church for a visitor; own dates set the schedule', async () => {
    const { makePledge, pledgeStanding } = await import('../rules');
    const { w, ctx } = world();
    const r = ok(makePledge(w.state, pledgeInput({ memberId: 'pv-1', memberName: 'Esi Quaye', schedule: 'dates', dates: ['2027-03-01', '2027-01-15'], start: '2026-12-20', amount: 30001 }), treasurer, ctx(), AT));
    assert.equal(r.pledge.end, '2027-03-01');
    assert.deepEqual(pledgeStanding(r.state, r.pledge, TODAY).schedule, [{ date: '2027-01-15', amount: 15000 }, { date: '2027-03-01', amount: 15001 }]);
  });

  it('raising a pledge is immediate; reducing asks finance and changes nothing until agreed', async () => {
    const { changePledge, decidePledgeChange, pledgeStanding } = await import('../rules');
    const { w, apply } = world();
    const kwame = w.pledges.find((p) => p.id === 'pl-member-kwame')!;
    const me: Actor = { name: 'Kwame Asare', personId: kwame.personId, role: 'member' };
    const start = pledgeStanding(w.state, kwame, TODAY).amount;
    const ask = ok(changePledge(w.state, kwame, start - 50000, me, AT, 'School fees this term'));
    apply(ask);
    assert.equal(pledgeStanding(w.state, kwame, TODAY).amount, start);
    assert.ok(pledgeStanding(w.state, kwame, TODAY).pending);
    assert.equal(decidePledgeChange(w.state, ask.change.id, true, me, AT).ok, false, 'members do not decide');
    apply(ok(decidePledgeChange(w.state, ask.change.id, true, treasurer, AT)));
    assert.equal(pledgeStanding(w.state, kwame, TODAY).amount, start - 50000);
  });

  it('project status: cancelling needs a reason, flags money received, and stops new pledges and payments', async () => {
    const { setProjectStatus, makePledge, projectTotals } = await import('../rules');
    const { w, ctx, apply } = world();
    assert.equal(setProjectStatus(w.state, 'camp-ahodwo-children', 'Cancelled', ADMIN, ctx(), AT).ok, false);
    const r = ok(setProjectStatus(w.state, 'camp-ahodwo-children', 'Cancelled', ADMIN, ctx(), AT, 'Land not secured'));
    const camp = INITIAL_CAMPAIGNS.find((c) => c.id === 'camp-ahodwo-children')!;
    const received = projectTotals(w.state, camp, { pledges: w.pledges }).received - projectTotals(w.state, camp, { pledges: w.pledges }).before;
    assert.equal(r.held, received);
    apply(r);
    assert.equal(projectTotals(w.state, camp, { pledges: w.pledges }).received - projectTotals(w.state, camp, { pledges: w.pledges }).before, received, 'never moved automatically');
    assert.equal(makePledge(w.state, pledgeInput({ campaignId: camp.id }), { name: 'Yaw Mensah', personId: 'pm-yaw', role: 'member' }, ctx(), AT).ok, false);
    assert.equal(setProjectStatus(w.state, camp.id, 'Open', ADMIN, ctx(), AT).ok, false, 'cancelled is final');
    assert.equal(setProjectStatus(w.state, 'camp-building', 'Closed', treasurer, ctx(), AT).ok, false, 'a branch treasurer cannot close a whole church project');
  });

  it('whole church projects are received by HQ; a branch treasurer manages only their own branch’s project', async () => {
    const { saveProject } = await import('../rules');
    const { w } = world();
    assert.match((saveProject(w.state, 'camp-x', { status: 'Draft', branches: 'all', treasury: 'ahodwo', showProgress: true }, ADMIN, AT) as { why: string }).why, /HQ treasury/);
    assert.ok(saveProject(w.state, 'camp-x', { status: 'Draft', branches: ['ahodwo'], treasury: 'ahodwo', showProgress: true }, treasurer, AT).ok);
    assert.equal(saveProject(w.state, 'camp-x', { status: 'Draft', branches: ['branch-1'], treasury: 'branch-1', showProgress: true }, treasurer, AT).ok, false);
  });

  it('12. project totals agree with the ledger and with Finance’s posted pledge income', async () => {
    const { projectTotals } = await import('../rules');
    const { w } = world();
    for (const camp of INITIAL_CAMPAIGNS) {
      const t = projectTotals(w.state, camp, { pledges: w.pledges });
      const ids = new Set(w.pledges.filter((p) => p.campaignId === camp.id).map((p) => p.id));
      const books = w.income.filter((e) => e.type === 'Income' && e.status === 'Posted' && ((e.pledgeId && ids.has(e.pledgeId)) || e.projectId === camp.id)).reduce((a, e) => a + e.amount, 0);
      assert.equal(t.received - t.before, books, camp.name);
      assert.equal(Object.values(t.byMonth).reduce((a, x) => a + x, 0), books, `${camp.name} by month`);
    }
  });

  it('extra giving above a pledge is linked to the project in the books and the ledger', async () => {
    const { projectTotals } = await import('../rules');
    const { w, ctx, apply } = world();
    const pledge = w.pledges.find((p) => p.id === 'pl-member-abena')!;
    const camp = INITIAL_CAMPAIGNS.find((c) => c.id === pledge.campaignId)!;
    const before = projectTotals(w.state, camp, { pledges: w.pledges });
    const r = ok(logPayment(w.state, tithe({ total: 200000, items: [{ purpose: 'pledge', amount: 200000, pledgeId: pledge.id }] }), ABENA, ctx(), AT));
    apply(r);
    const done = ok(confirm(w.state, r.submission.id, treasurer, ctx(), AT, { overPledge: 'extra' }));
    apply(done);
    const after = projectTotals(w.state, camp, { pledges: w.pledges });
    assert.equal(after.received, before.received + 200000);
    assert.ok(after.extra > 0);
    assert.ok(done.income.some((e) => e.projectId === camp.id && !e.pledgeId));
  });

  it('reminders only when the member wants them, at most once a month', async () => {
    const { canRemind, setReminders } = await import('../rules');
    const { w } = world();
    const kwame = w.pledges.find((p) => p.id === 'pl-member-kwame')!;
    assert.ok(canRemind(w.state, kwame, TODAY));
    assert.equal(canRemind(w.state, { ...kwame, lastReminder: '2026-12-10T09:00:00.000Z' }, TODAY), false);
    const off = ok(setReminders(w.state, kwame, false, { name: 'Kwame Asare', personId: kwame.personId, role: 'member' }, AT));
    assert.equal(canRemind(off.state, kwame, TODAY), false);
    assert.equal(canRemind(w.state, w.pledges.find((p) => p.id === 'pl-member-abena')!, TODAY), false, 'Abena turned reminders off');
  });
});

describe('pledge changes', () => {
  it('a pledge cannot be lowered below what is already given (cancelling is still a request)', async () => {
    const { changePledge, pledgePaid } = await import('../rules');
    const { w } = world();
    const abena = w.pledges.find((p) => p.id === 'pl-member-abena')!;
    const given = pledgePaid(w.state, abena);
    assert.match((changePledge(w.state, abena, given - 100, ABENA, AT) as { why: string }).why, /already given/);
    assert.ok(changePledge(w.state, abena, 0, ABENA, AT).ok);
  });
});

describe('welfare dues', () => {
  const plan = (s: GivingState) => s.duesPlans.find((p) => p.id === SAMPLE_DUES_PLAN)!;

  it('only finance excuses a member, with a private reason; the member sees Not required for those months only', async () => {
    const { exemptMember } = await import('../rules');
    const { w, ctx } = world();
    const input = { memberId: 'pm-abena', planId: SAMPLE_DUES_PLAN, from: '2027-01', to: '2027-03', reason: '' };
    assert.match((exemptMember(w.state, input, treasurer, ctx(), AT) as { why: string }).why, /reason/);
    assert.equal(exemptMember(w.state, { ...input, reason: 'x' }, ABENA, ctx(), AT).ok, false);
    assert.equal(exemptMember(w.state, { ...input, reason: 'x' }, B1_TREASURER, ctx(), AT).ok, false, 'another branch');
    const r = ok(exemptMember(w.state, { ...input, reason: 'Hospital stay' }, treasurer, ctx(), AT));
    const grid = duesMonths(r.state, 'pm-abena', plan(r.state), '2027');
    assert.deepEqual(grid.slice(0, 4).map((m) => m.state), ['Not required', 'Not required', 'Not required', 'Not paid']);
    assert.ok(!JSON.stringify(r.state.audit[0]).includes('Hospital'), 'the reason is not in the audit trail');
    assert.equal(exemptMember(r.state, { ...input, from: '2027-02', to: undefined, reason: 'again' }, treasurer, ctx(), AT).ok, false, 'no overlap');
  });

  it('ending an exemption brings the member back from the next month', async () => {
    const { endExemption, duesRow } = await import('../rules');
    const { w, ctx } = world();
    assert.ok(duesRow(w.state, 'p-6', plan(w.state), TODAY).exempt, 'sample: Yaw Darko is excused');
    const r = ok(endExemption(w.state, 'dx-sample', '2026-11', treasurer, ctx(), AT));
    const row = duesRow(r.state, 'p-6', plan(r.state), TODAY);
    assert.equal(row.exempt, false);
    assert.equal(duesMonths(r.state, 'p-6', plan(r.state), '2026')[11].state, 'Not paid');
  });

  it('a member’s dues row: paid up to, months paid and months left', async () => {
    const { duesRow } = await import('../rules');
    const { w } = world();
    const abena = duesRow(w.state, 'pm-abena', plan(w.state), TODAY);
    assert.equal(abena.upTo, '2026-12');
    assert.equal(abena.paidThisYear, 3);
    assert.equal(abena.left, 0);
    const kofi = duesRow(w.state, 'p-5', plan(w.state), TODAY);
    assert.ok(kofi.left > 0, 'Kofi’s dues are waiting');
    assert.ok(kofi.waiting > 0);
  });

  it('plans: HQ finance only; editing never changes the rate or start; new plans start this month or later', async () => {
    const { savePlan } = await import('../rules');
    const { w } = world();
    const p = plan(w.state);
    assert.equal(savePlan(w.state, { ...p, name: 'Dues' }, treasurer, AT, TODAY).ok, false);
    const r = ok(savePlan(w.state, { id: p.id, name: 'Welfare fund dues', covers: p.covers, branches: 'all', often: 'Quarterly', minAge: 18, start: '2020-01', amount: 1 }, hq, AT, TODAY));
    assert.deepEqual(r.plan.rates, p.rates);
    assert.equal(r.plan.start, p.start);
    assert.equal(r.plan.often, 'Quarterly');
    assert.match((savePlan(w.state, { name: 'Youth dues', covers: '', branches: ['ahodwo'], start: '2026-11', amount: 1000 }, hq, AT, TODAY) as { why: string }).why, /this month or later/);
    assert.ok(savePlan(w.state, { name: 'Youth dues', covers: '', branches: ['ahodwo'], start: '2027-01', amount: 1000 }, hq, AT, TODAY).ok);
  });

  it('collected against expected counts only months due so far and leaves out excused months', async () => {
    const { duesCollected } = await import('../rules');
    const { w } = world();
    const abena = duesCollected(w.state, plan(w.state), ['pm-abena'], '2026', TODAY);
    assert.deepEqual(abena, { expected: 7500, collected: 7500 });
    const yaw = duesCollected(w.state, plan(w.state), ['p-6'], '2026', TODAY);
    assert.equal(yaw.expected, 2500, 'October only: November and December are excused');
  });

  it('dues never decide who receives welfare help: the care code does not read dues', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const files = readdirSync('src/care').filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'));
    for (const f of files) assert.doesNotMatch(readFileSync(`src/care/${f}`, 'utf8'), /ledger\/|duesMonths|paidUpTo|duesRow/, f);
  });
});

describe('reconciliation, statements, messages and reports', () => {
  const ACC = async (id: string) => (await import('../../data/financeData')).ACCOUNTS.find((a) => a.id === id)!;

  it('B6: reference matches first; Yaw’s transfer is logged but not on the statement; an unknown deposit is on the statement but not logged', async () => {
    const { reconcileGiving } = await import('../statement');
    const { w } = world();
    const momo = reconcileGiving(await ACC('ahodwo-momo'), '2026-12', w.income, w.state);
    assert.ok(momo.some((r) => r.kind === 'matched' && r.sub?.clientKey === 'seed-kofi'), 'Kofi matched by reference');
    assert.ok(momo.some((r) => r.kind === 'unlogged' && /unidentified/i.test(r.line.description)));
    const bank = reconcileGiving(await ACC('ahodwo-bank'), '2026-12', w.income, w.state);
    assert.ok(bank.some((r) => r.kind === 'missing' && r.sub.clientKey === 'seed-yaw'));
    assert.ok(!momo.some((r) => r.kind === 'possible' && r.sub.status === 'Confirmed'), 'never a possible match to something already confirmed');
  });

  it('a possible match is only a suggestion: reconciling confirms nothing', async () => {
    const { reconcileGiving } = await import('../statement');
    const { w, ctx, apply } = world();
    apply(ok(logPayment(w.state, tithe({ clientKey: 'k-near', reference: 'TYPO-123', total: 15000, items: [{ purpose: 'tithe', amount: 15000, month: '2026-12' }], datePaid: '2026-12-19' }), ABENA, ctx(), AT)));
    const before = JSON.stringify(w.state.submissions.map((x) => x.status));
    reconcileGiving(await ACC('ahodwo-momo'), '2026-12', w.income, w.state);
    assert.equal(JSON.stringify(w.state.submissions.map((x) => x.status)), before);
  });

  it('a line nobody logged can be linked to a member once, or left unidentified once, by finance for that branch', async () => {
    const { reconcileGiving } = await import('../statement');
    const { linkLine, leaveUnidentified } = await import('../rules');
    const { w, ctx, apply } = world();
    const acc = await ACC('ahodwo-momo');
    const line = reconcileGiving(acc, '2026-12', w.income, w.state).find((r) => r.kind === 'unlogged')! as { key: string; line: { date: string; amount: number; reference: string } };
    const input = { memberId: 'pm-abena', memberName: 'Abena Owusu', branchId: 'ahodwo' as const, method: 'momo' as const, datePaid: line.line.date, reference: line.line.reference, total: line.line.amount, items: [{ purpose: 'tithe' as const, amount: line.line.amount, month: '2026-12' }] };
    assert.equal(leaveUnidentified(w.state, line.key, 'ahodwo', B1_TREASURER, AT).ok, false);
    const books = booked(w.income, 'pm-abena', 'Tithes');
    const r = ok(linkLine(w.state, line.key, input, treasurer, ctx(), AT));
    apply(r);
    assert.equal(booked(w.income, 'pm-abena', 'Tithes'), books + line.line.amount);
    assert.equal(linkLine(w.state, line.key, input, treasurer, ctx(), AT).ok, false, 'never twice');
    assert.equal(leaveUnidentified(w.state, line.key, 'ahodwo', treasurer, AT).ok, false);
    const after = reconcileGiving(acc, '2026-12', w.income, w.state);
    assert.ok(!after.some((r) => r.kind === 'unlogged' && r.key === line.key && !r.note), 'now matched or marked');
  });

  it('A6: a statement has confirmed lines only, by type; corrections are included; every download is recorded', async () => {
    const { statementOf, recordStatement } = await import('../rules');
    const { w, ctx } = world();
    const kofi = statementOf(w.state, 'p-5', '2026-01-01', '2026-12-31');
    assert.ok(!kofi.groups.some((g) => g.lines.some((l) => l.submissionId === w.state.submissions.find((x) => x.clientKey === 'seed-kofi')!.id)), 'waiting left out');
    const ama = statementOf(w.state, 'pm-ama', '2026-01-01', '2026-12-31');
    assert.equal(ama.groups.find((g) => g.purpose === 'tithe')!.total, 15000, 'GHS 200 reversed and GHS 150 entered: GHS 150');
    assert.equal(recordStatement(w.state, 'p-5', '2026-01-01', '2026-12-31', ABENA, ctx(), AT).ok, false, 'not someone else’s');
    const r = ok(recordStatement(w.state, 'p-5', '2026-01-01', '2026-12-31', KOFI, ctx(), AT));
    assert.equal(r.state.audit[0].action, 'Downloaded statement');
  });

  it('messages: in the app with details; phone and SMS notices never show amounts, and only when Settings allows SMS', async () => {
    const { givingMessages, noticeFor, NOTICE_TEXT } = await import('../messages');
    const { w } = world();
    const yaw = givingMessages(w.state, 'pm-yaw', { pledges: w.pledges, campaigns: INITIAL_CAMPAIGNS }, TODAY);
    assert.ok(yaw.some((m) => m.kind === 'details' && m.action));
    const abena = givingMessages(w.state, 'pm-abena', { pledges: w.pledges, campaigns: INITIAL_CAMPAIGNS }, TODAY);
    assert.ok(abena.some((m) => m.kind === 'confirmed') && abena.some((m) => m.kind === 'pledge-made'));
    for (const text of Object.values(NOTICE_TEXT)) assert.doesNotMatch(text, /GHS|\d/);
    assert.equal(noticeFor(abena[0], false), null);
  });

  it('12. reports agree with the main finance figures: tithes by month equal posted tithe income; pledge totals match projects', async () => {
    const { tithesByMonth, portalVsTreasurer, byMethod, pledgesByProject, givingIncome } = await import('../reports');
    const { projectTotals } = await import('../rules');
    const { w } = world();
    const main = w.income.filter((e) => e.type === 'Income' && e.status === 'Posted' && e.category === 'Tithes' && e.date.startsWith('2026')).reduce((a, e) => a + e.amount, 0);
    assert.equal(tithesByMonth(w.income, 'all', '2026').reduce((a, r) => a + r.total, 0), main);
    const split = portalVsTreasurer(w.income, 'all', '2026');
    assert.equal(split.Tithes.portal + split.Tithes.treasurer, main);
    const all = givingIncome(w.income, 'all', '2026').reduce((a, e) => a + e.amount, 0);
    assert.equal(Object.values(byMethod(w.income, 'all', '2026')).reduce((a, x) => a + x, 0), all);
    for (const p of pledgesByProject(w.state, INITIAL_CAMPAIGNS, w.pledges, 'all', () => 'ahodwo')) {
      const t = projectTotals(w.state, p.campaign, { pledges: w.pledges });
      assert.equal(p.received, t.received, p.campaign.name);
      assert.equal(p.left, t.left, p.campaign.name);
    }
    const ahodwo = tithesByMonth(w.income, ['ahodwo'], '2026');
    assert.ok(ahodwo.every((r) => [...r.byBranch.keys()].every((b) => b === 'ahodwo')), 'a branch sees only its own');
  });

  it('settings: only the ways of paying finance allows, and a screenshot where required', () => {
    const { w, ctx } = world();
    assert.match((logPayment(w.state, tithe({ clientKey: 'k-s1' }), ABENA, ctx(), AT, { methods: ['cash', 'bank'] }) as { why: string }).why, /cannot be logged/);
    assert.match((logPayment(w.state, tithe({ clientKey: 'k-s2' }), ABENA, ctx(), AT, { proofFor: ['momo'] }) as { why: string }).why, /screenshot/);
  });
});

describe('member giving settings in the rules', () => {
  it('settings words become ways of paying; unknown words are ignored', async () => {
    const { methodsFrom } = await import('../types');
    assert.deepEqual(methodsFrom(['MoMo', 'bank', 'Card', 'Payment link', 'Cash', 'Cheque']), ['momo', 'bank', 'card', 'link', 'cash']);
    assert.deepEqual(methodsFrom([]), []);
  });

  it('reminders stay at least a month apart even if a shorter gap is asked for', async () => {
    const { canRemind } = await import('../rules');
    const { w } = world();
    const p = { ...w.pledges[0], lastReminder: '2026-12-10T09:00:00.000Z' };
    assert.equal(canRemind(w.state, p, TODAY, 7), false);
  });
});
