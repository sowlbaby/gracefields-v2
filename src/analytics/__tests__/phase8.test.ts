import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { SEED_ACCESS, userOf } from '../../settings/access';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { buildViewer } from '../access';
import { blankSpec, fieldsFor, runSpec, TOPIC_MAP } from '../builder';
import { forecastFor, timingsIn } from '../explore8';
import { DEFAULT_FILTERS, Filters, resolvePeriod } from '../filters';
import { forecast, WeekPoint } from '../forecast';
import { getDataset } from '../generate';
import { buildReport } from '../reports';
import { canOpenSaved, EMPTY_SAVED, nextRun, runSchedule, saveReport, saveSchedule, SavedStore } from '../savedStore';
import { LOG_START, timingOf } from '../serviceLog';
import { computeMetric, Ctx } from '../service';
import { buildIndex, Index, sessionsIn } from '../summaries';
import { addDays } from '../time';

let idx: Index;
const TARGETS = { 'insights.changePct': 10, 'insights.minPeople': 20, 'targets.followUp': 90, 'targets.dqServices': 95, 'targets.dqProfiles': 90, 'targets.reportsOnTime': 100 };
const ctxFor = (userId: string, f: Partial<Filters> = {}, state = SEED_STATE): Ctx => ({
  idx,
  state,
  viewer: buildViewer(state, userOf(state, userId)!),
  filters: { ...DEFAULT_FILTERS, ...f },
  settings: { targets: TARGETS, activity: activityRule(state), absentWorship: 2, stall: {} },
  finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS },
});
const NOW = '2026-12-23T10:30:00Z';

before(() => {
  idx = buildIndex(getDataset());
});

describe('forecast', () => {
  const weeks = (n: number, value = (k: number) => 100 + (k % 4), good = (_k: number) => true): WeekPoint[] =>
    Array.from({ length: n }, (_, k) => ({ date: addDays('2025-01-05', 7 * k), value: good(k) ? value(k) : null, good: good(k), special: false }));

  it('needs 52 good weeks in the last 56, otherwise says not enough history', () => {
    const f = forecast(weeks(51));
    assert.equal(f.ok, false);
    if (!f.ok) assert.match(f.reason, /Not enough history/);
    const gappy = forecast(weeks(80, undefined, (k) => k < 60 || k % 3 !== 0));
    assert.equal(gappy.ok, false, 'a patchy last year is not enough');
  });

  it('gives a range for the next 8 weeks around a steady series, with the middle inside it', () => {
    const f = forecast(weeks(80));
    assert.ok(f.ok);
    if (!f.ok) return;
    assert.equal(f.points.length, 8);
    for (const p of f.points) assert.ok(p.low <= p.mid && p.mid <= p.high && p.mid >= 95 && p.mid <= 110, JSON.stringify(p));
    assert.equal(f.points[0].date, addDays(addDays('2025-01-05', 7 * 79), 7));
  });

  it('carries last year’s season: a week that was high last year is forecast high', () => {
    const w = weeks(80, () => 100);
    // Two weeks ahead of the last week (79) is week 81; a year before that is week 29.
    w[29] = { ...w[29], value: 160 };
    const f = forecast(w);
    assert.ok(f.ok);
    if (f.ok) assert.ok(f.points[1].mid > 140, String(f.points[1].mid));
  });

  it('church forecast adds up the branches with enough history and names the one left out', () => {
    const ctx = ctxFor('u-asante');
    const all = forecastFor(ctx, ctx.viewer.branches, 'attendance');
    assert.ok(all.ok);
    assert.deepEqual(all.left.map((l) => l.name), ['Branch 6']);
    const parts = all.included.length;
    assert.equal(parts, 8);
    const ahodwo = forecastFor(ctx, ['ahodwo'], 'attendance');
    assert.ok(ahodwo.points[0].mid < all.points[0].mid);
    const b6 = forecastFor(ctx, ['branch-6'], 'attendance');
    assert.equal(b6.ok, false);
    assert.match(b6.reason ?? '', /Not enough history/);
  });
});

describe('service log', () => {
  it('logs only recorded Sunday services from July 2026, the same every time', () => {
    const ss = sessionsIn(idx, ['ahodwo', 'branch-5'], '2026-06-01', '2026-12-23');
    for (const s of ss) {
      const t = timingOf(s);
      if (s.type !== 'sunday' || !s.recorded || s.date < LOG_START) assert.equal(t, null);
      if (t) assert.deepEqual(timingOf(s), t);
    }
  });

  it('started on time is one figure everywhere: metric, report and page data agree', () => {
    const ctx = ctxFor('u-asante', { period: 'last-12-weeks' });
    const m = computeMetric('services.onTime', ctx);
    const doc = buildReport('service-time', ctx)!;
    assert.equal(doc.figures[0].display, m.display);
    const ts = timingsIn(ctx, resolvePeriod(ctx.filters), ctx.viewer.branches);
    assert.equal(m.den, ts.length);
    const b5 = ts.filter((t) => t.branchId === 'branch-5');
    const others = ts.filter((t) => t.branchId !== 'branch-5');
    assert.ok(b5.filter((t) => t.startDelay > 5).length / b5.length > others.filter((t) => t.startDelay > 5).length / others.length, 'Branch 5 starts late more often');
  });
});

describe('further standard reports', () => {
  it('consolidated performance: branches plus HQ Central equal the church income total', () => {
    const ctx = ctxFor('u-asante');
    const doc = buildReport('church-performance', ctx)!;
    const t = doc.tables.find((x) => x.id === 'consolidated')!;
    assert.equal(t.rows.length, 10);
    assert.equal(t.rows.at(-1)![0], 'HQ Central');
    const sum = t.rows.reduce((n, r) => n + (r[4] as number), 0);
    assert.equal(t.total![4], sum);
    assert.equal(sum, computeMetric('finance.income', ctx, { period: doc.period }).value);
  });

  it('care summary is counts only and hides groups under 5, plus the next smallest when one would be hidden', () => {
    const doc = buildReport('care-summary', ctxFor('u-asante'))!;
    const types = doc.tables.find((x) => x.id === 'types')!;
    const hidden = types.rows.filter((r) => r[1] === 'Fewer than 5');
    assert.notEqual(hidden.length, 1);
    for (const r of types.rows) if (typeof r[1] === 'number') assert.ok(r[1] >= 5);
    assert.ok(!doc.tables.some((x) => x.cols.some((c) => c.label === 'Name')));
  });

  it('the Sunday review now shows planned against actual time', () => {
    const doc = buildReport('sunday-review', ctxFor('u-asante'))!;
    assert.ok(doc.tables.find((x) => x.id === 'times')!.rows.length > 0);
    assert.equal(doc.figures[3].key, 'services.onTime');
  });

  it('reports follow each role: the pastor sees one branch, the treasurer finance only', () => {
    assert.equal(buildReport('church-performance', ctxFor('u-mensah-d')), null);
    assert.equal(buildReport('service-time', ctxFor('u-mensah-d'))!.tables[0].rows.length, 1);
    assert.equal(buildReport('event-performance', ctxFor('u-adjei-k')), null);
    assert.ok(buildReport('reconciliation', ctxFor('u-adjei-k')));
  });
});

describe('report builder', () => {
  it('offers only the topics and fields a role may see', () => {
    const go = ctxFor('u-asante').viewer;
    const tr = ctxFor('u-adjei-k').viewer;
    assert.ok(!fieldsFor(go, TOPIC_MAP.income).some((f) => f.id === 'giver'), 'GO has no individual giving');
    assert.ok(fieldsFor(tr, TOPIC_MAP.income).some((f) => f.id === 'giver'));
    assert.equal(runSpec(ctxFor('u-agyemang'), blankSpec('people')), null, 'members have no analytics');
  });

  it('runs with the viewer’s own branches and leaves out fields they may not see', () => {
    const spec = { ...blankSpec('income'), fields: ['giver', 'ledger', 'category'], group: 'ledger', measure: 'amount' };
    const pastor = runSpec(ctxFor('u-mensah-d'), spec)!;
    assert.deepEqual(pastor.rows.map((r) => r[0]), ['Ahodwo (Main)']);
    assert.deepEqual(pastor.hidden, ['Giver']);
  });

  it('single gifts and single care requests are never listed one by one without the right grant', () => {
    assert.equal(runSpec(ctxFor('u-asante'), { ...blankSpec('income'), measure: 'amount' })!.needsGroup, true);
    assert.equal(runSpec(ctxFor('u-asante'), blankSpec('care'))!.needsGroup, true);
    assert.ok(!runSpec(ctxFor('u-adjei-k'), { ...blankSpec('income'), measure: 'amount' })!.needsGroup);
  });

  it('a group of care requests under 5 is hidden, and a single hidden one takes the next smallest with it', () => {
    const out = runSpec(ctxFor('u-asante'), { ...blankSpec('care'), group: 'type' })!;
    const hidden = out.rows.filter((r) => r[1] === 'Fewer than 5');
    assert.ok(hidden.length !== 1);
    for (const r of out.rows) if (typeof r[1] === 'number') assert.ok(r[1] >= 5);
    assert.equal(out.series.length, out.rows.length - hidden.length);
  });

  it('a shared report opens for the roles it is shared with and re-checks access each time', () => {
    const go = ctxFor('u-asante').viewer;
    const r = saveReport(EMPTY_SAVED, { name: 'Members by age', spec: { ...blankSpec('people'), group: 'age' }, share: ['resident-pastor'], viewer: go, now: NOW });
    assert.ok(r.ok);
    if (!r.ok) return;
    const rep = r.store.reports[0];
    assert.equal(canOpenSaved(SEED_STATE, ctxFor('u-mensah-d').viewer, rep), true);
    assert.equal(canOpenSaved(SEED_STATE, ctxFor('u-adjei-k').viewer, rep), false);
    assert.equal(canOpenSaved(SEED_STATE, ctxFor('u-agyemang').viewer, rep), false);
    const pastorRows = runSpec(ctxFor('u-mensah-d'), rep.spec)!;
    assert.equal(pastorRows.rowCount, runSpec(ctxFor('u-asante', { branch: 'ahodwo' }), rep.spec)!.rowCount);
    assert.equal(saveReport(r.store, { id: rep.id, name: 'Mine now', spec: rep.spec, share: [], viewer: ctxFor('u-mensah-d').viewer, now: NOW }).ok, false, 'only the owner changes it');
  });
});

describe('schedules', () => {
  it('works out the next send', () => {
    assert.equal(nextRun({ frequency: 'weekly', day: 1, time: '07:00' }, '2026-12-23T10:00:00Z'), '2026-12-28T07:00:00Z');
    assert.equal(nextRun({ frequency: 'monthly', day: 5, time: '09:30' }, '2026-12-23T10:00:00Z'), '2027-01-05T09:30:00Z');
    assert.equal(nextRun({ frequency: 'quarterly', day: 2, time: '08:00' }, '2026-12-23T10:00:00Z'), '2027-01-02T08:00:00Z');
  });

  const make = (recipients: string[], channels: ('email' | 'sms' | 'whatsapp' | 'in-app')[]): SavedStore => {
    const r = saveSchedule(EMPTY_SAVED, { report: 'std:monday-summary', title: 'Monday branch summary', branch: 'all', frequency: 'weekly', day: 1, time: '07:00', recipients, channels, createdBy: 'u-asante', active: true }, NOW);
    assert.ok(r.ok);
    return r.ok ? r.store : EMPTY_SAVED;
  };

  it('checks each person at send time: no access is logged, a missing phone fails, messages carry a link only', () => {
    const s = make(['u-mensah-d', 'u-agyemang', 'u-darko'], ['sms', 'in-app']);
    const r = runSchedule(s, { id: s.schedules[0].id, state: SEED_STATE, now: NOW, church: 'Gracefields Chapel', link: 'https://example.org/r/abc' });
    assert.ok(r.ok);
    if (!r.ok) return;
    const d = r.store.deliveries;
    const pastor = d.filter((x) => x.recipientId === 'u-mensah-d');
    assert.deepEqual(pastor.map((x) => x.status), ['Sent', 'Sent']);
    assert.match(pastor[0].detail, /Ahodwo \(Main\) only/);
    assert.equal(pastor[0].message, 'Gracefields Chapel: Monday branch summary is ready. Sign in to open it: https://example.org/r/abc');
    assert.ok(d.filter((x) => x.recipientId === 'u-agyemang').every((x) => x.status === 'No access'));
    const eunice = d.filter((x) => x.recipientId === 'u-darko');
    assert.deepEqual(eunice.map((x) => x.status), ['Failed', 'Sent'], 'no phone fails the SMS, the in-app note still goes');
    assert.equal(eunice[0].detail, 'No phone number on file.');
  });

  it('stops sending to someone whose access ended', () => {
    const s = make(['u-mensah-d'], ['email']);
    const suspended = { ...SEED_STATE, access: { ...SEED_ACCESS, users: SEED_ACCESS.users.map((u) => (u.id === 'u-mensah-d' ? { ...u, status: 'Suspended' as const } : u)) } };
    const r1 = runSchedule(s, { id: s.schedules[0].id, state: suspended, now: NOW, church: 'G', link: 'L' });
    assert.ok(r1.ok);
    if (!r1.ok) return;
    assert.equal(r1.store.deliveries[0].status, 'Stopped');
    assert.deepEqual(r1.store.schedules[0].stopped, ['u-mensah-d']);
    const r2 = runSchedule(r1.store, { id: s.schedules[0].id, state: SEED_STATE, now: NOW, church: 'G', link: 'L' });
    assert.ok(r2.ok);
    if (r2.ok) assert.equal(r2.store.deliveries.length, 1, 'never sent to again');
  });
});
