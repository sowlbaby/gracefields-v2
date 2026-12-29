import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { BRANCH_LEDGERS, FinanceEntry, INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { userOf } from '../../settings/access';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { BRANCH_IDS } from '../../settings/branches';
import { buildViewer } from '../access';
import { comparePeriod, DEFAULT_FILTERS, Filters, filtersToSearch, parseFilters, resolvePeriod } from '../filters';
import { generateDataset, getDataset, memberOn } from '../generate';
import { ANALYTICS_PHASE, isReleased, METRICS } from '../registry';
import * as X from '../explore';
import { goodNewsAndConcerns, scorecard } from '../service';
import { safeCell } from '../../components/analytics/AnalyticsCharts';
import { SETTING_MAP } from '../../settings/registry';
import { change, completeness, fmtChange, isSuppressed, leavesOutTooFew, rate, suppressParts } from '../rules';
import { activityBreakdown, computeMetric, Ctx } from '../service';
import { buildIndex, Index, sessionsIn } from '../summaries';
import { addDays, dayNumber, fromDayNumber, weekday } from '../time';
import { AVisitor } from '../types';

const user = (id: string) => userOf(SEED_STATE, id)!;
const settings = { targets: { 'targets.activeMembers': 80, 'targets.checkIn': 95, 'targets.followUp': 90, 'targets.reportsOnTime': 100 }, activity: activityRule(SEED_STATE), absentWorship: 2, stall: { first: 7, regular: 28, 'nmc-enrolled': 45, 'nmc-completed': 30, encounter: 14, 'passed-out': 21, department: 21 } };
let idx: Index;
const ctxFor = (userId: string, f: Partial<Filters> = {}, over: Partial<Ctx> = {}): Ctx => ({
  idx,
  state: SEED_STATE,
  viewer: buildViewer(SEED_STATE, user(userId)),
  filters: { ...DEFAULT_FILTERS, ...f },
  settings,
  finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS },
  ...over,
});

before(() => {
  idx = buildIndex(getDataset());
});

describe('dates', () => {
  it('day numbers match the calendar, Accra time (no daylight saving)', () => {
    for (const d of ['2025-07-01', '2026-02-28', '2026-03-01', '2026-12-23', '2024-02-29']) {
      assert.equal(fromDayNumber(dayNumber(d)), d);
      assert.equal(weekday(d), new Date(`${d}T12:00:00Z`).getUTCDay());
    }
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  });
});

describe('rules', () => {
  it('a rate shows the count behind it', () => {
    assert.equal(rate(31, 50).display, '62% (31 of 50)');
  });
  it('a rate of fewer than 20 people shows counts only', () => {
    const r = rate(7, 12);
    assert.equal(r.state, 'too-few');
    assert.equal(r.value, null);
    assert.equal(r.display, '7 of 12');
    assert.equal(rate(7, 12, false).state, 'ok');
  });
  it('nothing to count is not zero', () => {
    assert.equal(rate(0, 0).state, 'no-data');
  });
  it('hides sensitive figures under 5 people, never zero', () => {
    assert.equal(isSuppressed(4), true);
    assert.equal(isSuppressed(5), false);
    assert.equal(isSuppressed(0), false);
  });
  it('hides a second part so the first cannot be worked out by subtraction', () => {
    const parts = suppressParts([
      { key: 'a', value: 100, people: 40 },
      { key: 'b', value: 30, people: 3 },
      { key: 'c', value: 50, people: 12 },
    ]);
    assert.deepEqual(parts.filter((p) => p.hidden).map((p) => p.key), ['b', 'c']);
    assert.deepEqual(suppressParts([{ key: 'b', value: 30, people: 3 }, { key: 'c', value: 5, people: 2 }, { key: 'a', value: 9, people: 30 }]).filter((p) => p.hidden).map((p) => p.key), ['b', 'c']);
  });
  it('a filter that leaves out 1 to 4 people is hidden', () => {
    assert.equal(leavesOutTooFew(96, 100), true);
    assert.equal(leavesOutTooFew(100, 100), false);
    assert.equal(leavesOutTooFew(90, 100), false);
  });
  it('completeness warns under 80%', () => {
    assert.equal(completeness(32, 36).label, 'Attendance recorded for 32 of 36 services');
    assert.equal(completeness(32, 36).warn, false);
    assert.equal(completeness(28, 36).warn, true);
  });
  it('changes read as points for rates and percent for counts', () => {
    assert.equal(fmtChange(change(0.62, 0.55), 'pp'), '+7 pts');
    assert.equal(fmtChange(change(90, 100)), '−10.0%');
    assert.equal(fmtChange(change(5, 0)), '+5');
  });
});

describe('filters and periods', () => {
  it('round trips through the address, leaving defaults out', () => {
    assert.equal(filtersToSearch(DEFAULT_FILTERS), '');
    const f: Filters = { ...DEFAULT_FILTERS, period: 'this-month', branch: 'branch-3', gender: 'F' };
    assert.deepEqual(parseFilters(filtersToSearch(f)), f);
  });
  it('ignores values that are not allowed', () => {
    assert.deepEqual(parseFilters('?period=forever&branch=branch-99&age=old'), DEFAULT_FILTERS);
  });
  it('week periods end on the last Sunday and compare by whole weeks', () => {
    const p = resolvePeriod({ period: 'last-4-weeks' });
    assert.equal(p.to, '2026-12-20');
    assert.equal(p.from, '2026-11-23');
    const c = comparePeriod(p, 'previous')!;
    assert.equal(c.to, '2026-11-22');
    assert.equal(weekday(c.from), 1);
    assert.equal(comparePeriod(p, 'last-year')!.from, '2025-11-24');
  });
  it('an unfinished month is "so far" and compares with the same days', () => {
    const p = resolvePeriod({ period: 'this-month' });
    assert.equal(p.soFar, true);
    assert.equal(p.to, '2026-12-23');
    const c = comparePeriod(p, 'previous')!;
    assert.equal(c.from, '2026-11-01');
    assert.equal(c.to, '2026-11-23');
  });
});

describe('sample data', () => {
  it('is the same every time', () => {
    const again = generateDataset();
    assert.equal(again.people.length, idx.ds.people.length);
    assert.equal(again.sessions.length, idx.ds.sessions.length);
  });
  it('tells the agreed stories', () => {
    const go = ctxFor('u-asante', { period: 'this-year' });
    const easter = sessionsIn(idx, [...BRANCH_IDS], '2026-04-05', '2026-04-05', 'sunday').reduce((n, s) => n + (s.mode === 'headcount' ? s.headcount : s.present.length), 0);
    const normal = computeMetric('attendance.avgSunday', go).value!;
    assert.ok(easter > normal * 1.15, `Easter ${easter} should be well above a normal Sunday ${normal}`);
    const b3 = (from: string, to: string) => computeMetric('attendance.avgSunday', ctxFor('u-asante', { period: 'custom', from, to, branch: 'branch-3' })).value!;
    assert.ok(b3('2026-11-29', '2026-12-20') < b3('2026-08-30', '2026-10-18') * 0.88, 'Branch 3 attendance falls in the last 8 weeks');
    const q4 = computeMetric('visitors.firstTime', ctxFor('u-asante', { period: 'custom', from: '2026-10-01', to: '2026-12-23', branch: 'branch-8' })).value!;
    assert.ok(q4 < 20, 'Branch 8 has very few visitors');
    const b6 = computeMetric('attendance.servicesRecorded', ctxFor('u-asante', { period: 'last-12-weeks', branch: 'branch-6', service: 'sunday' }));
    assert.ok(b6.num! <= 8, 'Branch 6 has missing Sundays');
  });
  it('people who left are not members after they left', () => {
    const p = idx.ds.people.find((x) => x.recordId === 'PER-1014')!;
    assert.equal(memberOn(p, '2026-05-01'), true);
    assert.equal(memberOn(p, '2026-06-01'), false);
  });
});

describe('attendance', () => {
  it('counts each person once for unique people', () => {
    const ctx = ctxFor('u-mensah-d', { period: 'last-4-weeks' });
    const named = sessionsIn(idx, ['ahodwo'], '2026-11-23', '2026-12-20').filter((s) => s.recorded && s.mode === 'individual');
    const expected = new Set(named.flatMap((s) => Array.from(s.present))).size;
    const attendances = named.reduce((n, s) => n + s.present.length, 0);
    const r = computeMetric('attendance.uniquePeople', ctx);
    assert.equal(r.value, expected);
    assert.ok(attendances > expected);
    assert.equal(computeMetric('attendance.visitsPerPerson', ctx).value, attendances / expected);
  });
  it('never adds a headcount and names for the same service', () => {
    const s = idx.ds.sessions.find((x) => x.mode === 'headcount' && x.recorded)!;
    assert.equal(s.present.length, 0);
  });
  it('shows how complete the records are', () => {
    const r = computeMetric('attendance.total', ctxFor('u-asante', { branch: 'branch-6', period: 'last-12-weeks' }));
    assert.ok(r.completeness && r.completeness.recorded < r.completeness.scheduled);
    assert.match(r.completeness!.label, /^Attendance recorded for \d+ of \d+ services$/);
  });
});

describe('visitors', () => {
  const visitor = (i: number, firstVisit: string, second?: string): AVisitor => ({ i, person: 0, branchId: 'ahodwo', firstVisit, visits: second ? [firstVisit, second] : [firstVisit], source: 'Walk-in', attempts: 0, stages: {} });
  it('only counts visitors who have had 6 full weeks for second visits', () => {
    const visitors = [
      ...Array.from({ length: 30 }, (_, i) => visitor(i, '2026-10-04', i < 12 ? '2026-10-18' : undefined)),
      ...Array.from({ length: 10 }, (_, i) => visitor(100 + i, '2026-12-13', '2026-12-20')),
    ];
    const ctx = ctxFor('u-asante', { period: 'custom', from: '2026-10-01', to: '2026-12-20' }, { idx: { ...idx, ds: { ...idx.ds, visitors } } });
    const r = computeMetric('visitors.secondVisit', ctx);
    assert.equal(r.num, 12);
    assert.equal(r.den, 30);
    assert.match(r.note!, /10 newer visitors/);
    const early = computeMetric('visitors.secondVisit', ctxFor('u-asante', { period: 'custom', from: '2026-12-01', to: '2026-12-20' }, { idx: { ...idx, ds: { ...idx.ds, visitors } } }));
    assert.equal(early.state, 'too-early');
  });
  it('a visitor whose 72 hours have not passed is not judged', () => {
    const visitors = [visitor(1, '2026-12-21'), visitor(2, '2026-12-22')];
    const r = computeMetric('visitors.contacted72h', ctxFor('u-asante', { period: 'custom', from: '2026-12-21', to: '2026-12-23' }, { idx: { ...idx, ds: { ...idx.ds, visitors } } }));
    assert.equal(r.state, 'too-early');
  });
});

describe('finance', () => {
  const entry = (e: Partial<FinanceEntry>): FinanceEntry => ({ id: `t-${Math.random()}`, ledgerId: 'ahodwo', type: 'Income', date: '2026-12-15', category: 'General offerings', method: 'Cash', amount: 100000, source: 'Manual', recordedBy: 'Test', recordedAt: '2026-12-15T10:00:00Z', status: 'Posted', ...e }) as FinanceEntry;
  const finance = (entries: FinanceEntry[]) => ({ finance: { entries, reports: INITIAL_REPORTS } });
  const period = { period: 'custom' as const, from: '2026-12-14', to: '2026-12-20', branch: 'ahodwo' as const };
  it('leaves out transfers, unapproved entries and reversed amounts', () => {
    const entries = [
      entry({}),
      entry({ amount: 50000 }),
      entry({ type: 'Transfer', amount: 900000, direction: 'in' }),
      entry({ status: 'Pending approval', amount: 70000 }),
      entry({ amount: -50000, reversalOf: 'x' }),
    ];
    const r = computeMetric('finance.income', ctxFor('u-asante', period, finance(entries)));
    assert.equal(r.value, 100000);
    assert.match(r.note!, /not approved yet is left out/);
  });
  it('hides a total made only of named gifts from fewer than 5 people', () => {
    const entries = [1, 2, 3].map((n) => entry({ giverId: `g-${n}`, giverName: `Giver ${n}` }));
    assert.equal(computeMetric('finance.income', ctxFor('u-asante', period, finance(entries))).state, 'suppressed');
  });
  it('matches the Finance module totals for a branch', () => {
    const r = computeMetric('finance.income', ctxFor('u-asante', period));
    const expected = INITIAL_ENTRIES.filter((e) => e.ledgerId === 'ahodwo' && e.type === 'Income' && e.status === 'Posted' && e.date >= period.from && e.date <= period.to).reduce((n, e) => n + e.amount, 0);
    assert.equal(r.value, expected);
  });
  it('counts weekly reports per branch ledger', () => {
    const r = computeMetric('finance.reportsSubmitted', ctxFor('u-asante'));
    assert.equal(r.den, BRANCH_LEDGERS.length);
  });
  it('compares with history brought forward from the books', () => {
    const r = computeMetric('finance.income', ctxFor('u-asante', { period: 'last-52-weeks', compare: 'previous' }));
    assert.equal(r.compare?.state, 'no-data');
    const q = computeMetric('finance.income', ctxFor('u-asante', { period: 'last-12-weeks', compare: 'last-year' }));
    assert.equal(q.compare?.state, 'ok');
  });
});

describe('people', () => {
  it('splits members into Active, At risk, Inactive and Exempt', () => {
    const { result, parts } = activityBreakdown(ctxFor('u-asante'));
    const total = parts.reduce((n, p) => n + p.value, 0);
    assert.equal(total, computeMetric('people.members', ctxFor('u-asante')).value);
    assert.deepEqual(parts.map((p) => p.key), ['Active', 'At risk', 'Inactive', 'Exempt']);
    assert.equal(result.state, 'ok');
  });
  it('leaves Exempt members out of the active rate', () => {
    const { parts } = activityBreakdown(ctxFor('u-asante'));
    const [a, r, i] = parts.map((p) => p.value);
    assert.equal(computeMetric('people.active', ctxFor('u-asante')).den, a + r + i);
  });
});

describe('access', () => {
  it('a resident pastor only sees their branch', () => {
    const v = buildViewer(SEED_STATE, user('u-mensah-d'));
    assert.deepEqual(v.branches, ['ahodwo']);
    assert.equal(v.tabs.branches, false);
    const all = computeMetric('people.members', ctxFor('u-asante')).value!;
    const own = computeMetric('people.members', ctxFor('u-mensah-d')).value!;
    assert.ok(own < all);
    // Another branch in the address (a shared link) shows nothing rather than leaking it.
    const other = computeMetric('people.members', ctxFor('u-mensah-d', { branch: 'branch-3' }));
    assert.equal(other.state, 'no-access');
    assert.equal(other.value, null);
  });
  it('a member has no analytics, a group leader only sees groups', () => {
    const m = buildViewer(SEED_STATE, user('u-agyemang'));
    assert.equal(Object.values(m.tabs).some(Boolean), false);
    const h = buildViewer(SEED_STATE, user('u-adjei-y'));
    assert.deepEqual(Object.entries(h.tabs).filter(([, on]) => on).map(([t]) => t), ['groups']);
  });
  it('individual giving needs a grant', () => {
    assert.equal(buildViewer(SEED_STATE, user('u-asante')).individualGiving, false);
  });
});

describe('registry', () => {
  it('every metric is fully defined', () => {
    const keys = new Set<string>();
    for (const m of METRICS) {
      assert.ok(!keys.has(m.key), `duplicate ${m.key}`);
      keys.add(m.key);
      for (const f of ['name', 'definition', 'formula', 'source', 'minData', 'visibleTo', 'owner'] as const) assert.ok(m[f], `${m.key} needs ${f}`);
    }
  });
  it('every metric released now has a calculation', () => {
    for (const m of METRICS.filter((x) => x.release <= ANALYTICS_PHASE)) {
      const r = computeMetric(m.key, ctxFor('u-asante'));
      assert.notEqual(r.state, 'not-available', `${m.key} is released but not calculated`);
    }
  });
  it('metrics not released yet say so', () => {
    const later = METRICS.find((m) => m.release > ANALYTICS_PHASE);
    // Once every metric is released, check the rule itself on a copy.
    if (later) assert.equal(computeMetric(later.key, ctxFor('u-asante')).state, 'not-available');
    else assert.equal(isReleased({ ...METRICS[0], release: ANALYTICS_PHASE + 1 }), false);
  });
  it('targets point at real settings', () => {
    for (const m of METRICS.filter((x) => x.target)) assert.ok(SETTING_MAP[m.target!], `${m.key} target ${m.target} is not a setting`);
  });
});

describe('attendance pages', () => {
  const p = () => resolvePeriod({ period: 'last-12-weeks' });
  it('someone at Bible study and the main service counts once that day', () => {
    const day = [...idx.days.values()].find((d) => d.byType['bible-study']?.individual && d.byType.sunday?.individual)!;
    assert.ok(day.uniquePeople < day.byType.sunday!.individual + day.byType['bible-study']!.individual);
    const parts = X.overlapParts(ctxFor('u-asante'), p(), [...BRANCH_IDS])!;
    assert.deepEqual(parts.map((x) => x.key), ['main', 'both', 'bible']);
    assert.ok(parts[1].value > 0);
  });
  it('frequency groups add up to the different people on Sundays', () => {
    const ctx = ctxFor('u-asante', { service: 'sunday' });
    const parts = X.frequencyParts(ctx, p(), [...BRANCH_IDS])!;
    const unique = new Set(sessionsIn(idx, [...BRANCH_IDS], p().from, p().to, 'sunday').filter((s) => s.recorded && s.mode === 'individual').flatMap((s) => Array.from(s.present))).size;
    assert.equal(parts.reduce((n, x) => n + x.value, 0), unique);
    assert.equal(X.frequencyParts(ctx, resolvePeriod({ period: 'last-week' }), [...BRANCH_IDS]), null, 'needs 4 weeks');
  });
  it('absentees skip Sundays with nothing recorded', () => {
    const ctx = ctxFor('u-asante');
    const list = X.absentees(ctx, p(), ['branch-6']);
    const named = sessionsIn(idx, ['branch-6'], addDays(p().to, -181), p().to, 'sunday').filter((s) => s.recorded && s.mode === 'individual');
    assert.ok(sessionsIn(idx, ['branch-6'], p().from, p().to, 'sunday').some((s) => !s.recorded), 'Branch 6 has missing Sundays');
    for (const a of list) {
      const after = named.filter((s) => s.date > a.lastSeen);
      assert.equal(a.missed, after.length);
      assert.ok(named.find((s) => s.date === a.lastSeen)!.present.includes(a.person));
      assert.ok(a.missed >= ctx.settings.absentWorship);
    }
  });
  it('a service nobody recorded is a gap, not zero', () => {
    const series = X.attendanceSeries(ctxFor('u-asante'), ['branch-6'], p().from, p().to, 'sunday');
    const gap = series.find((pt) => pt.missing.includes('branch-6'))!;
    assert.equal(gap.value, null);
    const all = X.attendanceSeries(ctxFor('u-asante'), [...BRANCH_IDS], p().from, p().to, 'sunday').find((pt) => pt.date === gap.date)!;
    assert.ok(all.value! > 0 && all.missing.includes('branch-6'), 'church total marks the missing branch');
  });
});

describe('visitors pages', () => {
  const p = () => resolvePeriod({ period: 'last-52-weeks' });
  it('the funnel follows the same people, so no stage is larger than the one before', () => {
    const parts = X.funnelParts(X.visitorsIn(ctxFor('u-asante'), p(), [...BRANCH_IDS]));
    for (let k = 1; k < parts.length; k++) assert.ok(parts[k].value <= parts[k - 1].value, parts[k].key);
  });
  it('contact speed groups cover every visitor once', () => {
    const ctx = ctxFor('u-asante');
    const total = X.visitorsIn(ctx, p(), [...BRANCH_IDS]).length;
    assert.equal(X.contactSpeedParts(ctx, p(), [...BRANCH_IDS]).reduce((n, x) => n + x.value, 0), total);
  });
  it('stalled people are past the limit and still coming', () => {
    const ctx = ctxFor('u-asante');
    for (const s of X.stalledPeople(ctx, [...BRANCH_IDS])) {
      assert.ok(s.days > s.limit);
      const v = idx.ds.visitors[s.visitor];
      assert.ok(memberOn(idx.ds.people[s.person], idx.ds.today) || v.visits.length > 1);
    }
  });
  it('the bottleneck shows before Encounter', () => {
    const by = new Map<string, number>();
    for (const s of X.stalledPeople(ctxFor('u-asante'), [...BRANCH_IDS])) by.set(s.stage, (by.get(s.stage) ?? 0) + 1);
    assert.ok((by.get('nmc-completed') ?? 0) > (by.get('encounter') ?? 0) * 5);
  });
  it('the third visit rate waits 10 weeks', () => {
    const r = computeMetric('visitors.thirdVisit', ctxFor('u-asante', { period: 'last-4-weeks' }));
    assert.equal(r.state, 'too-early');
  });
});

describe('summary', () => {
  it('has one row per goal and no overall score', () => {
    const rows = scorecard(ctxFor('u-asante', {}, { settings: { ...settings, targets: { ...settings.targets, 'targets.reach': 200, 'targets.grow': 45 } } }));
    assert.deepEqual(rows.map((r) => r.goal), ['reach', 'connect', 'grow', 'serve', 'give', 'care']);
    assert.equal(rows.find((r) => r.goal === 'give')!.met, null);
    assert.equal(rows.find((r) => r.goal === 'reach')!.met !== null, true);
  });
  it('good news and concerns follow the thresholds in Settings', () => {
    const loose = goodNewsAndConcerns(ctxFor('u-asante', {}, { settings: { ...settings, targets: { ...settings.targets, 'insights.changePct': 1, 'insights.minPeople': 1 } } }));
    const strict = goodNewsAndConcerns(ctxFor('u-asante', {}, { settings: { ...settings, targets: { ...settings.targets, 'insights.changePct': 90, 'insights.minPeople': 5000 } } }));
    assert.ok(loose.good.length + loose.concerns.length > 0);
    assert.equal(strict.quiet, true);
    assert.ok(loose.good.length <= 3 && loose.concerns.length <= 3);
  });
});

describe('downloads', () => {
  it('text that a spreadsheet would run is kept as text', () => {
    assert.equal(safeCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
    assert.equal(safeCell('+233 24 000'), "'+233 24 000");
    assert.equal(safeCell(-5), '-5');
    assert.equal(safeCell(null), '');
  });
});

describe('Dataset built in slices', () => {
  it('pausing between steps gives exactly the same numbers, and the page and the services share one copy', async () => {
    const { loadDataset } = await import('../generate');
    // generateDataset runs the same paused steps straight through; two runs must match.
    const a = generateDataset();
    const b = generateDataset();
    assert.equal(a.people.length, b.people.length);
    assert.equal(a.sessions.reduce((n, s) => n + s.present.length + s.headcount, 0), b.sessions.reduce((n, s) => n + s.present.length + s.headcount, 0));
    assert.deepEqual(a.visitors.slice(0, 50), b.visitors.slice(0, 50));
    assert.equal(await loadDataset(), getDataset());
  });
});
