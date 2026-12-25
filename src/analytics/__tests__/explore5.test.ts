import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { userOf } from '../../settings/access';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { buildViewer } from '../access';
import { DEFAULT_FILTERS, Filters, resolvePeriod } from '../filters';
import { getDataset } from '../generate';
import * as Z from '../explore5';
import { analyse } from '../insights';
import { METRIC_MAP } from '../registry';
import { computeMetric, Ctx } from '../service';
import { buildIndex, Index } from '../summaries';
import { addDays } from '../time';

let idx: Index;
const TARGETS = { 'insights.changePct': 10, 'insights.minPeople': 20, 'targets.followUp': 90, 'targets.dqServices': 95, 'targets.dqProfiles': 90, 'targets.reportsOnTime': 100 };
const ctxFor = (userId: string, f: Partial<Filters> = {}): Ctx => ({
  idx,
  state: SEED_STATE,
  viewer: buildViewer(SEED_STATE, userOf(SEED_STATE, userId)!),
  filters: { ...DEFAULT_FILTERS, ...f },
  settings: { targets: TARGETS, activity: activityRule(SEED_STATE), absentWorship: 2, stall: {} },
  finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS },
});
const total = (xs: { value: number }[]) => xs.reduce((n, x) => n + x.value, 0);

before(() => {
  idx = buildIndex(getDataset());
});

describe('finance', () => {
  it('income and expense breakdowns add up to the headline totals', () => {
    for (const period of ['last-12-weeks', 'this-year'] as const) {
      const ctx = ctxFor('u-asante', { period });
      const p = resolvePeriod(ctx.filters);
      const income = computeMetric('finance.income', ctx).value!;
      for (const by of ['category', 'method', 'branch', 'service'] as const) assert.equal(total(Z.incomeParts(ctx, p, ctx.viewer.branches, by)), income, `${period} ${by}`);
      assert.equal(total(Z.expenseParts(ctx, p, ctx.viewer.branches)), computeMetric('finance.expenses', ctx).value!, period);
      assert.equal(Z.expenseParts(ctx, p, ctx.viewer.branches).length >= 14, true);
    }
  });

  it('monthly totals add up to the period', () => {
    const ctx = ctxFor('u-asante', { period: 'this-year' });
    const p = resolvePeriod(ctx.filters);
    const months = Z.monthlyMoney(ctx, ctx.viewer.branches, p.from, p.to);
    assert.equal(months.reduce((n, m) => n + m.income, 0), computeMetric('finance.income', ctx).value);
  });

  it('cash on hand moves by exactly income − expenses ± transfers', () => {
    const ctx = ctxFor('u-asante');
    const a = '2026-11-01';
    const b = '2026-11-30';
    const diff = Z.cashOnHand(ctx, b, ctx.viewer.branches) - Z.cashOnHand(ctx, a, ctx.viewer.branches);
    const p = { from: addDays(a, 1), to: b, label: '', soFar: false, weeks: null };
    const inc = total(Z.posted(ctx, p, ctx.viewer.branches, 'Income').map((e) => ({ value: e.amount })));
    const exp = total(Z.posted(ctx, p, ctx.viewer.branches, 'Expense').map((e) => ({ value: e.amount })));
    const set = new Set<string>(Z.ledgersFor(ctx, ctx.viewer.branches));
    const tr = INITIAL_ENTRIES.filter((e) => e.type === 'Transfer' && e.status === 'Posted' && set.has(e.ledgerId) && e.date >= p.from && e.date <= p.to).reduce((n, e) => n + (e.direction === 'in' ? e.amount : -e.amount), 0);
    assert.equal(diff, inc - exp + tr);
  });

  it('cash cover is not recorded before balances start', () => {
    const r = computeMetric('finance.cashCover', ctxFor('u-asante', { period: 'custom', from: '2026-01-01', to: '2026-03-31' }));
    assert.equal(r.state, 'not-recorded');
  });

  it('remittances: Branch 5 and 8 await confirmation, Branch 2 differs, nothing before October 2026', () => {
    const ctx = ctxFor('u-asante');
    const rows = Z.remittanceRows(ctx, resolvePeriod(ctx.filters), ctx.viewer.branches);
    assert.ok(rows.every((r) => r.month >= '2026-10'));
    const nov = (b: string) => rows.find((r) => r.ledgerId === b && r.month === '2026-11')!;
    assert.equal(nov('branch-5').status, 'Awaiting confirmation');
    assert.equal(nov('branch-8').status, 'Awaiting confirmation');
    assert.equal(nov('branch-2').status, 'Amount differs');
    assert.equal(nov('ahodwo').status, 'Confirmed');
  });

  it('report rows add up and reconciliation leaves out months that have not ended', () => {
    const ctx = ctxFor('u-asante');
    const p = resolvePeriod(ctx.filters);
    for (const r of Z.reportRows(ctx, p, ctx.viewer.branches)) assert.equal(r.onTime + r.late + r.missing, r.due);
    const rec = Z.reconciliationRows(ctx, p, ctx.viewer.branches);
    assert.deepEqual(rec.map((r) => r.month), ['2026-10', '2026-11']);
    assert.ok(rec[1].open.some((a) => a.startsWith('HQ Central')));
  });

  it('named givers are counts only and need the individual giving permission', () => {
    assert.equal(computeMetric('finance.givers', ctxFor('u-asante')).state, 'no-access');
    const t = computeMetric('finance.givers', ctxFor('u-adjei-k', { period: 'this-year' }));
    assert.equal(t.state, 'ok');
    const g = Z.giverCounts(ctxFor('u-adjei-k'), resolvePeriod({ period: 'this-year' }), ctxFor('u-adjei-k').viewer.branches);
    // Nothing that names a giver comes back.
    assert.deepEqual(Object.keys(g).sort(), ['lapsed', 'named', 'new', 'perGiver', 'regular', 'total']);
    assert.ok(g.regular <= g.named && g.new <= g.named);
  });

  it('top share needs at least 50 givers', () => {
    const r = computeMetric('finance.topShare', ctxFor('u-adjei-k', { period: 'this-year' }));
    assert.equal(r.state, 'too-few');
  });

  it('a branch treasurer sees only their own branch ledger', () => {
    const ctx = ctxFor('u-owusu-k');
    assert.deepEqual(Z.ledgersFor(ctx, ctx.viewer.branches), ['ahodwo']);
  });
});

describe('care', () => {
  it('pastoral cases are left out while Pastoral care is off; prayer requests count', () => {
    const ctx = ctxFor('u-asante');
    const items = Z.careIn(ctx, ctx.viewer.branches);
    assert.ok(items.length > 0 && items.every((c) => c.kind === 'prayer'));
    assert.equal(computeMetric('care.load', ctx).state, 'not-used');
    assert.equal(computeMetric('care.open', ctx).state, 'ok');
  });

  it('waiting means open with no first response after 7 days; anonymous requests count in totals', () => {
    const ctx = ctxFor('u-asante');
    const p = resolvePeriod(ctx.filters);
    const s = Z.careSummary(ctx, p, ctx.viewer.branches);
    for (const c of s.waiting) assert.ok(c.openedAt <= addDays(p.to, -8) && (!c.firstResponseAt || c.firstResponseAt > p.to));
    assert.ok(s.anonymous > 0);
    assert.ok(s.opened.some((c) => c.anonymous));
  });

  it('a Resident Pastor sees only their branch in care', () => {
    const ctx = ctxFor('u-mensah-d');
    assert.ok(Z.careIn(ctx, ctx.viewer.branches).every((c) => c.branchId === 'ahodwo'));
  });

  it('active again means At risk at the start and Active at the end', () => {
    const r = computeMetric('care.reengaged', ctxFor('u-asante'));
    assert.equal(r.state, 'ok');
    assert.ok((r.value ?? 0) > 0);
  });
});

describe('branches and data quality', () => {
  it('branch rows use the same numbers as every other page and keep branch order', () => {
    const ctx = ctxFor('u-asante');
    const rows = Z.branchRows(ctx, ctx.viewer.branches, (k, b) => computeMetric(k, ctx, { branch: b }));
    assert.deepEqual(rows.map((r) => r.branchId), ctx.viewer.branches);
    for (const r of rows) {
      assert.equal(r.values['attendance.avgSunday'].display, computeMetric('attendance.avgSunday', ctx, { branch: r.branchId }).display);
      assert.equal(r.group, Z.sizeGroup(r.members));
    }
    // Branch 6 records too few services: a concern, and it needs support.
    // Below target in most branches is church-wide: only a branch where it also fell carries it as a concern.
    const gaps = Z.churchWideGaps(rows);
    assert.ok(gaps.includes('people.completeProfiles'), `gaps ${gaps}`);
    for (const k of gaps) for (const r of rows) if (r.concerns.includes(k)) assert.ok(r.values[k].fell, `${r.branchId} ${k}`);
    assert.ok(rows.filter(Z.needsSupport).length < rows.length, 'not every branch needs support');
    const b6 = rows.find((r) => r.branchId === 'branch-6')!;
    assert.ok(b6.concerns.includes('attendance.servicesRecorded'));
  });

  it('every data check points at a real metric; sign ins are judged only for this week', () => {
    for (const c of Z.QUALITY_CHECKS) assert.ok(METRIC_MAP[c.metric], c.metric);
    const au = computeMetric('system.activeUsers', ctxFor('u-badu'));
    assert.equal(au.state, 'ok');
    assert.equal(computeMetric('system.activeUsers', ctxFor('u-badu', { period: 'custom', from: '2026-01-01', to: '2026-03-31' })).state, 'not-recorded');
    const w = computeMetric('visitors.withOwner', ctxFor('u-asante'));
    assert.equal(w.state, 'ok');
    const p = resolvePeriod(DEFAULT_FILTERS);
    assert.equal(w.den! - w.num!, Z.visitorsWithoutOwner(ctxFor('u-asante'), p, ctxFor('u-asante').viewer.branches).length);
  });

  it('branches comparison is church-wide only', () => {
    assert.equal(computeMetric('branches.comparison', ctxFor('u-mensah-d')).state, 'no-access');
  });

  it('new rules point to their pages', () => {
    const rules = analyse(ctxFor('u-asante'));
    assert.ok(rules.some((i) => i.rule === 'remittance' && i.pages.includes('finance')));
    assert.ok(rules.some((i) => i.rule === 'finance-reports' && i.pages.includes('quality')));
    assert.ok(rules.some((i) => i.rule === 'care-waiting' && i.pages.includes('care')));
    // A role without finance never gets finance findings.
    assert.ok(!analyse(ctxFor('u-agyemang')).some((i) => i.rule === 'remittance'));
  });
});

