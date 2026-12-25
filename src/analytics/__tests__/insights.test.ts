import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { userOf } from '../../settings/access';
import { BRANCH_IDS } from '../../settings/branches';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { BranchId } from '../../settings/types';
import { buildViewer } from '../access';
import { DEFAULT_FILTERS, Filters } from '../filters';
import { branchOn, getDataset, memberOn } from '../generate';
import { actionResult, analyse, earlyWarnings, forPage, Insight, MAX_INSIGHTS, stepFlows, sundayChange, windows } from '../insights';
import { Ctx } from '../service';
import { buildIndex, Index, sessionsIn } from '../summaries';
import { addDays, monthEnd } from '../time';

const STALL = { first: 7, regular: 28, 'nmc-enrolled': 45, 'nmc-completed': 30, encounter: 14, 'passed-out': 21, department: 21 };
const settingsWith = (changePct = 10, minPeople = 20) => ({ targets: { 'insights.changePct': changePct, 'insights.minPeople': minPeople }, activity: activityRule(SEED_STATE), absentWorship: 2, stall: STALL });
let idx: Index;
const ctxFor = (userId: string, f: Partial<Filters> = {}, over: Partial<Ctx> = {}): Ctx => ({
  idx,
  state: SEED_STATE,
  viewer: buildViewer(SEED_STATE, userOf(SEED_STATE, userId)!),
  filters: { ...DEFAULT_FILTERS, ...f },
  settings: settingsWith(),
  finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS },
  ...over,
});
const ALL = [...BRANCH_IDS] as BranchId[];
const byId = (xs: Insight[], id: string) => xs.find((i) => i.id === id);

before(() => {
  idx = buildIndex(getDataset());
});

describe('change, contribution and drivers', () => {
  it('branch parts add up to the church change', () => {
    const { total } = sundayChange(ctxFor('u-asante'), ALL);
    const parts = total.parts.reduce((n, p) => n + p.abs, 0);
    assert.ok(Math.abs(parts - total.abs) < 1e-9, `${parts} vs ${total.abs}`);
  });
  it('the Branch 3 fall is found and explained by fewer people, not less often', () => {
    const b3 = byId(analyse(ctxFor('u-asante')), 'change:branch-3')!;
    assert.ok(b3, 'Branch 3 change insight');
    assert.equal(b3.tone, 'concern');
    assert.match(b3.finding, /Branch 3 fell \d+%/);
    assert.match(b3.why!, /Fewer different people came/);
    assert.match(b3.why!, /as often as before/);
    assert.ok(b3.people!.ids.length > 0 && b3.action);
  });
  it('Branch 6 gets a data warning, never a change finding', () => {
    const all = analyse(ctxFor('u-asante'));
    assert.ok(byId(all, 'data:branch-6'));
    assert.equal(byId(all, 'change:branch-6'), undefined);
    assert.ok(sundayChange(ctxFor('u-asante'), ALL).total.left.includes('branch-6'));
  });
  it('flags a change only when both thresholds in Settings are met', () => {
    const strictPct = analyse(ctxFor('u-asante', {}, { settings: settingsWith(50, 20) }));
    const strictPeople = analyse(ctxFor('u-asante', {}, { settings: settingsWith(10, 500) }));
    assert.equal(strictPct.filter((i) => i.rule === 'change' || i.rule === 'unusual').length, 0);
    assert.equal(strictPeople.filter((i) => i.rule === 'change' || i.rule === 'unusual').length, 0);
  });
  it('special days never count as change: Christmas Sunday is left out', () => {
    const all = analyse(ctxFor('u-asante'));
    assert.ok(all.every((i) => !i.finding.includes('20 Dec 2026')));
    const { now } = windows(ctxFor('u-asante'));
    const ahodwo = sundayChange(ctxFor('u-asante'), ['ahodwo']).byBranch[0];
    const withXmas = sessionsIn(idx, ['ahodwo'], now.from, now.to, 'sunday').filter((s) => s.recorded);
    const avgAll = withXmas.reduce((n, s) => n + s.present.length, 0) / withXmas.length;
    assert.ok(ahodwo.now < avgAll, 'the comparable average is below the one that includes Christmas');
  });
});

describe('unusual result', () => {
  const end = '2026-12-13';
  const withSession = (change: (s: { present: Int32Array; recorded: boolean; headcount: number }) => void) => {
    const ds = getDataset();
    const sessions = ds.sessions.map((s) => (s.branchId === 'branch-4' && s.date === end && s.type === 'sunday' ? (() => { const c = { ...s }; change(c); return c; })() : s));
    return buildIndex({ ...ds, sessions });
  };
  it('a very low service is flagged', () => {
    const low = withSession((s) => { s.present = s.present.slice(0, 10); s.headcount = 10; });
    const all = analyse(ctxFor('u-asante', { period: 'custom', from: '2026-11-16', to: end }, { idx: low }));
    assert.equal(byId(all, 'unusual:branch-4:sunday')?.tone, 'concern');
  });
  it('a service nobody recorded is not called unusual', () => {
    const gap = withSession((s) => { s.recorded = false; });
    const all = analyse(ctxFor('u-asante', { period: 'custom', from: '2026-11-16', to: end }, { idx: gap }));
    assert.equal(byId(all, 'unusual:branch-4:sunday'), undefined);
  });
});

describe('early warning', () => {
  it('lists regular members missing for 4 weeks, with reasons and no score', () => {
    const ctx = ctxFor('u-asante');
    const list = earlyWarnings(ctx, ALL);
    assert.ok(list.length > 0);
    const { now } = windows(ctx);
    for (const w of list.slice(0, 40)) {
      assert.ok(w.before >= w.of / 2);
      assert.ok(memberOn(idx.ds.people[w.person], now.to));
      const recent = sessionsIn(idx, [w.branch], now.from, now.to, 'sunday').filter((s) => s.recorded);
      assert.ok(recent.every((s) => !s.present.includes(w.person)));
    }
    const card = byId(analyse(ctx), 'early-warning')!;
    assert.match(card.action!, /care, not discipline/);
    assert.ok(!('score' in card));
    assert.ok(card.people!.ids.every((i) => card.people!.detail[i].startsWith('Came ')));
  });
});

describe('pathway and visitors', () => {
  it('the bottleneck is before Encounter, judged against its own past', () => {
    const neck = byId(analyse(ctxFor('u-asante')), 'bottleneck:nmc-completed')!;
    assert.ok(neck, 'bottleneck insight');
    const flow = stepFlows(ctxFor('u-asante'), ALL).find((f) => f.stage === 'nmc-completed')!;
    assert.ok(flow.recent < flow.past * 0.9);
    assert.match(neck.why!, /may be linked/);
  });
  it('cohorts use only months where everyone had 4 weeks to return', () => {
    const c = byId(analyse(ctxFor('u-asante')), 'cohort:second-visit');
    if (!c) return;
    const month = /visited in (\w+ \d{4})/.exec(c.finding)![1];
    const iso = new Date(`1 ${month} 12:00Z`).toISOString().slice(0, 7);
    assert.ok(addDays(monthEnd(iso), 28) <= idx.ds.today);
  });
});

describe('ranking, dismissals and results', () => {
  it('shows at most 5 per page and hides a dismissed one until it gets worse', () => {
    const ctx = ctxFor('u-asante');
    const all = analyse(ctx);
    const page = forPage(all, 'summary', {}, ctx);
    assert.ok(page.shown.length <= MAX_INSIGHTS);
    const top = page.shown[0];
    const same = forPage(all, 'summary', { [top.id]: { reason: 'Already being handled', affected: top.affected, at: '2026-12-01', by: 'x' } }, ctx);
    assert.ok(!same.shown.some((i) => i.id === top.id) && same.hidden.some((i) => i.id === top.id));
    const worse = forPage(all, 'summary', { [top.id]: { reason: 'Already being handled', affected: Math.floor(top.affected / 2), at: '2026-12-01', by: 'x' } }, ctx);
    assert.ok(worse.shown.some((i) => i.id === top.id), 'back once it got worse');
  });
  it('attendance insights stay off the Visitors page and the other way round', () => {
    const ctx = ctxFor('u-asante');
    const all = analyse(ctx);
    assert.ok(forPage(all, 'visitors', {}, ctx).shown.every((i) => ['cohort', 'bottleneck', 'follow-up'].includes(i.rule)));
    assert.ok(forPage(all, 'attendance', {}, ctx).shown.every((i) => ['change', 'unusual', 'early-warning', 'data'].includes(i.rule)));
  });
  it('what happened 4 weeks after tasks were created', () => {
    const ctx = ctxFor('u-asante');
    assert.ok('due' in actionResult(ctx, { kind: 'tasks', at: idx.ds.today, people: [1], created: 1 }));
    const at = addDays(idx.ds.today, -42);
    const s = sessionsIn(idx, ['ahodwo'], addDays(at, 1), addDays(at, 28), 'sunday').find((x) => x.recorded && x.mode === 'individual')!;
    const came = Array.from(s.present).slice(0, 3).filter((i) => branchOn(idx.ds.people[i], at) === 'ahodwo');
    const r = actionResult(ctx, { kind: 'tasks', at, people: came, created: came.length });
    assert.ok(!('due' in r) && r.cameBack === came.length);
  });
});

describe('access', () => {
  it('a Resident Pastor only gets findings and people from their own branch', () => {
    const all = analyse(ctxFor('u-mensah-d'));
    assert.ok(all.length > 0);
    for (const i of all) {
      assert.ok(!i.branch || i.branch === 'ahodwo', i.id);
      for (const p of i.people?.ids ?? []) {
        const person = idx.ds.people[p];
        assert.ok(person.branches.some((b) => b.branchId === 'ahodwo'), `${i.id} person ${p}`);
      }
    }
  });
  it('someone with no analytics access gets nothing', () => {
    assert.deepEqual(analyse(ctxFor('u-agyemang')), []);
  });
});
