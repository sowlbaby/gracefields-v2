import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { accessOf, userOf } from '../../settings/access';
import { BRANCH_IDS } from '../../settings/branches';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { BranchId } from '../../settings/types';
import { buildViewer } from '../access';
import { DEFAULT_FILTERS, Filters, resolvePeriod } from '../filters';
import { getDataset } from '../generate';
import * as Y from '../explore4';
import { analyse } from '../insights';
import { isReleased, METRICS } from '../registry';
import { computeMetric, Ctx } from '../service';
import { buildIndex, Index } from '../summaries';
import { addDays, monthOf } from '../time';

let idx: Index;
const ctxFor = (userId: string, f: Partial<Filters> = {}, dup = 45): Ctx => ({
  idx,
  state: SEED_STATE,
  viewer: buildViewer(SEED_STATE, userOf(SEED_STATE, userId)!),
  filters: { ...DEFAULT_FILTERS, ...f },
  settings: { targets: {}, activity: activityRule(SEED_STATE), absentWorship: 2, duplicateThreshold: dup, stall: {} },
  finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS },
});
const ALL = [...BRANCH_IDS] as BranchId[];
const total = (xs: { value: number }[]) => xs.reduce((n, x) => n + x.value, 0);

before(() => {
  idx = buildIndex(getDataset());
});

describe('people', () => {
  it('the growth bridge adds up: start + gains − losses = end', () => {
    for (const period of ['last-12-weeks', 'this-year', 'last-52-weeks'] as const) {
      const p = resolvePeriod({ period });
      for (const b of [ALL, ['ahodwo'] as BranchId[], ['branch-3'] as BranchId[]]) {
        const br = Y.growthBridge(ctxFor('u-asante'), p, b);
        assert.equal(br.start + total(br.gains) - total(br.losses), br.end, `${period} ${b.join()}`);
        assert.equal(br.unexplained, 0);
      }
    }
  });

  it('the bridge respects the gender filter', () => {
    const p = resolvePeriod({ period: 'this-year' });
    const w = Y.growthBridge(ctxFor('u-asante', { gender: 'F' }), p, ALL);
    const m = Y.growthBridge(ctxFor('u-asante', { gender: 'M' }), p, ALL);
    const all = Y.growthBridge(ctxFor('u-asante'), p, ALL);
    assert.equal(w.end + m.end, all.end);
    assert.equal(w.start + total(w.gains) - total(w.losses), w.end);
  });

  it('member breakdowns add up to the member count', () => {
    const ctx = ctxFor('u-asante');
    const p = resolvePeriod(ctx.filters);
    const n = Y.memberParts(ctx, p, ALL, 'branch', String).reduce((k, x) => k + x.value, 0);
    for (const by of ['gender', 'age', 'marital'] as const) assert.equal(total(Y.memberParts(ctx, p, ALL, by, String)), n, by);
  });

  it('retention leaves out relocated and deceased members and waits for each milestone', () => {
    const ctx = ctxFor('u-asante');
    const rows = Y.retentionGrid(ctx, ALL);
    assert.ok(rows.length >= 4);
    for (const r of rows) {
      const gone = r.people.filter((i) => idx.ds.events.some((e) => e.person === i && (e.kind === 'relocated' || e.kind === 'deceased')));
      assert.equal(r.excluded, gone.length, r.month);
      // A milestone that has not passed is null, never 0.
      Y.RETENTION_STEPS.forEach((s, k) => {
        const passed = `${monthOf(addDays(`${r.month}-01`, 0))}` <= monthOf(addDays(idx.ds.today, -s * 31));
        if (!passed && r.at[k] !== null) assert.fail(`${r.month} at ${s} months should be too early`);
      });
    }
    // New members drift: the share Active falls over the year for a mature month.
    const mature = rows.find((r) => r.at[3] !== null)!;
    assert.ok(mature.at[0]! > mature.at[3]!, `${mature.at}`);
  });

  it('the duplicate count follows the match strength in Settings', () => {
    const lo = Y.duplicatePairs(ctxFor('u-asante', {}, 30), ALL).length;
    const mid = Y.duplicatePairs(ctxFor('u-asante', {}, 45), ALL).length;
    const hi = Y.duplicatePairs(ctxFor('u-asante', {}, 90), ALL).length;
    assert.ok(lo > mid && mid > hi, `${lo} ${mid} ${hi}`);
    assert.ok(Y.duplicatePairs(ctxFor('u-asante', {}, 45), ALL).every((d) => d.strength >= 45));
  });

  it('Branch 6 keeps the poorest records', () => {
    const ctx = ctxFor('u-asante');
    const p = resolvePeriod(ctx.filters);
    const share = (b: BranchId) => { const r = Y.profileRows(ctx, p, [b]); return r.filter((x) => !x.gaps.length).length / r.length; };
    for (const b of ALL.filter((x) => x !== 'branch-6')) assert.ok(share('branch-6') < share(b), b);
  });
});

describe('groups and serving', () => {
  it('overload means 4 or more duties in one calendar month', () => {
    const ctx = ctxFor('u-asante');
    const p = resolvePeriod({ period: 'this-year' });
    const list = Y.overloadPeople(ctx, p, ALL);
    assert.ok(list.length > 0);
    const duties = Y.dutiesIn(ctx, p, ALL).filter((d) => d.outcome === 'Served' || d.outcome === 'Missed');
    for (const o of list.slice(0, 20)) {
      const per = new Map<string, number>();
      duties.filter((d) => d.person === o.person).forEach((d) => per.set(monthOf(d.date), (per.get(monthOf(d.date)) ?? 0) + 1));
      assert.equal(Math.max(...per.values()), o.most);
      assert.ok(o.most >= 4);
    }
    // The load bands cover everyone who served or missed.
    assert.equal(total(Y.loadParts(ctx, p, ALL)), new Set(duties.map((d) => d.person)).size);
  });

  it('vacancies count the positions each kind of group should have', () => {
    const ctx = ctxFor('u-asante');
    for (const r of Y.vacancyRows(ctx, ALL)) assert.equal(r.missing.length, Y.REQUIRED_POSITIONS[r.group.kind].length - r.group.leaders.length);
  });

  it('a group with no meeting in 28 days is quiet', () => {
    const ctx = ctxFor('u-asante');
    const p = resolvePeriod(ctx.filters);
    const cutoff = addDays(p.to, -27);
    for (const q of Y.quietGroups(ctx, p, ALL)) assert.ok(!q.lastMeeting || q.lastMeeting < cutoff);
  });

  it('a group leader sees only their own groups', () => {
    const leader = accessOf(SEED_STATE).users.find((u) => u.assignments.some((a) => a.groupIds?.length));
    if (!leader) return;
    const ctx = ctxFor(leader.id);
    const own = ctx.viewer.ownGroups!;
    assert.ok(Y.groupsIn(ctx, ALL).every((g) => own.includes(g.id)));
  });
});

describe('services and events', () => {
  it('Branch 5 approves the fewest schedules on time', () => {
    const ctx = ctxFor('u-asante');
    const parts = Y.scheduleParts(ctx, resolvePeriod({ period: 'this-year' }), ALL, String);
    const worst = [...parts].sort((a, b) => a.value - b.value)[0];
    assert.equal(worst.key, 'branch-5');
    for (const r of parts) assert.equal(r.onTime + r.late + r.missing, r.total);
  });

  it('event figures add up', () => {
    const ctx = ctxFor('u-asante');
    for (const e of Y.eventsIn(ctx, ALL)) {
      const s = Y.eventSummary(ctx, e, ALL);
      assert.equal(s.attended + s.noShow, s.registered, e.name);
      assert.ok(s.paid <= s.registered);
      assert.equal(s.collected + s.outstanding, e.registrations.filter((r) => r.due).length * e.fee, e.name);
      const curve = Y.registrationCurve(ctx, e, ALL);
      assert.equal(curve[curve.length - 1].total, s.registered, `${e.name} curve`);
      for (const ss of s.sessions) assert.ok(ss.present <= s.attended);
    }
  });

  it('a pastor sees only their own branch at a church-wide event', () => {
    const ctx = ctxFor('u-mensah-d');
    const e = idx.ds.programmes.find((x) => x.id === 'ae-charis-fire-2026')!;
    const mine = Y.eventSummary(ctx, e, ['ahodwo']);
    const all = Y.eventSummary(ctxFor('u-asante'), e, ALL);
    assert.ok(mine.registered > 0 && mine.registered < all.registered);
  });

  it('event visitors are not judged until 6 weeks after the event', () => {
    const ctx = ctxFor('u-asante');
    const carols = Y.eventSummary(ctx, idx.ds.programmes.find((x) => x.id === 'ae-carols-ahodwo-2026')!, ALL);
    assert.ok(carols.firstVisits.length > 0);
    assert.equal(carols.pathwayReady, false);
    const r = computeMetric('events.toPathway', ctxFor('u-asante', { period: 'last-12-weeks' }));
    assert.equal(r.state, 'too-early');
    const gospel = Y.eventSummary(ctx, idx.ds.programmes.find((x) => x.id === 'ae-gospel-360-2026')!, ALL);
    assert.equal(gospel.pathwayReady, true);
  });

  it('roster parts add up', () => {
    const ctx = ctxFor('u-asante');
    const s = Y.servingSummary(ctx, resolvePeriod({ period: 'this-year' }), ALL);
    assert.equal(s.filled + s.missed + s.unfilled, s.slots);
  });
});

describe('release and access', () => {
  it('every People, Groups and Services metric in this phase has a value or a reason', () => {
    const ctx = ctxFor('u-asante', { period: 'this-year' });
    for (const m of METRICS.filter((x) => isReleased(x) && ['people', 'groups', 'services'].includes(x.tab))) {
      const r = computeMetric(m.key, ctx);
      assert.notEqual(r.state, 'not-available', m.key);
    }
  });

  it('event fees follow the finance totals rule', () => {
    const member = computeMetric('events.fees', ctxFor('u-badu', { period: 'this-year' }));
    const go = computeMetric('events.fees', ctxFor('u-asante', { period: 'this-year' }));
    assert.equal(go.state, 'ok');
    assert.ok(['ok', 'no-access'].includes(member.state));
  });

  it('new rules point to their pages', () => {
    const rules = analyse(ctxFor('u-asante'));
    assert.ok(rules.some((i) => i.rule === 'quiet-groups' && i.pages.includes('groups')));
    assert.ok(rules.some((i) => i.rule === 'late-schedules' && i.pages.includes('services') && i.branch === 'branch-5'));
    assert.ok(rules.some((i) => i.rule === 'early-warning' && i.pages.includes('people')));
  });
});
