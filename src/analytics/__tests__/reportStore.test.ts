import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { userOf } from '../../settings/access';
import { DEFAULT_CHAINS } from '../../settings/approvals';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { buildViewer } from '../access';
import { DEFAULT_FILTERS, Filters, resolvePeriod } from '../filters';
import { getDataset } from '../generate';
import { buildReport, ReportDoc } from '../reports';
import { addAction, currentStep, decide, EMPTY_STORE, finalOf, mayDecide, ReportStore, submit, toggleAction, versionsOf } from '../reportStore';
import { Ctx } from '../service';
import { buildIndex, Index } from '../summaries';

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
const chain = DEFAULT_CHAINS.find((c) => c.id === 'branch-report')!;
const SECRETARY = 'Abena Osei';
const PASTOR = 'Rev. Daniel Mensah';
const HEAD = 'Mrs. Joyce Badu';
const GO = 'Rev. Kwabena Asante';
const T = (n: number) => `2026-12-24T09:0${n}:00Z`;
const ok = (r: ReturnType<typeof submit>) => {
  if (!r.ok) throw new Error(r.error);
  return r;
};

let doc: ReportDoc;
before(() => {
  idx = buildIndex(getDataset());
  doc = buildReport('monthly-branch', ctxFor('u-osei'))!;
});

describe('submit and approve', () => {
  it('the monthly branch report uses the Settings chain: Resident Pastor, then Head of Administration', () => {
    assert.equal(doc.def.chain, 'branch-report');
    assert.deepEqual(doc.branches, ['ahodwo']);
    const r = ok(submit(EMPTY_STORE, { doc, chain, by: SECRETARY, now: T(1) }));
    const sub = r.store.submissions[0];
    assert.equal(sub.status, 'Submitted');
    assert.equal(sub.version, 1);
    assert.deepEqual(sub.steps.map((x) => x.label), ['Resident Pastor', 'Head of Administration']);
  });

  it('only the holder of the current step may decide, never the person who sent it', () => {
    const s = ok(submit(EMPTY_STORE, { doc, chain, by: SECRETARY, now: T(1) })).store;
    const sub = s.submissions[0];
    assert.equal(mayDecide(SEED_STATE, sub, PASTOR), true);
    assert.equal(mayDecide(SEED_STATE, sub, HEAD), false, 'not their step yet');
    assert.equal(mayDecide(SEED_STATE, sub, GO), false);
    assert.equal(mayDecide(SEED_STATE, { ...sub, submittedBy: PASTOR }, PASTOR), false, 'own work');
    const r = decide(s, { id: sub.id, decision: 'Approved', by: HEAD, now: T(2), settings: SEED_STATE });
    assert.equal(r.ok, false);
  });

  it('the last approval makes the copy final; a later change to the records does not alter it', () => {
    let s: ReportStore = ok(submit(EMPTY_STORE, { doc, chain, by: SECRETARY, now: T(1), comment: 'Good month.' })).store;
    const id = s.submissions[0].id;
    const shown = s.submissions[0].doc.figures[0].display;
    s = ok(decide(s, { id, decision: 'Approved', by: PASTOR, now: T(2), settings: SEED_STATE })).store;
    assert.equal(s.submissions[0].status, 'Submitted');
    assert.equal(currentStep(s.submissions[0]), 1);
    s = ok(decide(s, { id, decision: 'Approved', by: HEAD, now: T(3), settings: SEED_STATE })).store;
    const fin = finalOf(s, s.submissions[0])!;
    assert.equal(fin.status, 'Final');
    assert.equal(fin.doc.status, 'Final');
    assert.equal(fin.finalAt, T(3));
    assert.equal(fin.comment, 'Good month.');
    // The live document changes; the snapshot does not.
    (doc.figures[0] as { display: string }).display = 'changed';
    assert.equal(fin.doc.figures[0].display, shown);
    (doc.figures[0] as { display: string }).display = shown;
    assert.equal(decide(s, { id, decision: 'Approved', by: HEAD, now: T(4), settings: SEED_STATE }).ok, false, 'nothing left to decide');
  });

  it('a correction needs a note, becomes version 2 with the changed figures, and keeps version 1', () => {
    let s: ReportStore = ok(submit(EMPTY_STORE, { doc, chain, by: SECRETARY, now: T(1) })).store;
    const v1 = s.submissions[0].id;
    s = ok(decide(s, { id: v1, decision: 'Approved', by: PASTOR, now: T(2), settings: SEED_STATE })).store;
    s = ok(decide(s, { id: v1, decision: 'Approved', by: HEAD, now: T(3), settings: SEED_STATE })).store;
    const later: ReportDoc = JSON.parse(JSON.stringify(doc));
    later.figures[0].display = '942 members';
    assert.equal(submit(s, { doc: later, chain, by: SECRETARY, now: T(4) }).ok, false);
    s = ok(submit(s, { doc: later, chain, by: SECRETARY, now: T(4), correctionNote: 'Two transfers in were recorded late.' })).store;
    const v2 = s.submissions[0];
    assert.equal(v2.version, 2);
    assert.equal(v2.correction!.note, 'Two transfers in were recorded late.');
    assert.deepEqual(v2.correction!.changes, [`Members: ${doc.figures[0].display} → 942 members`]);
    s = ok(decide(s, { id: v2.id, decision: 'Approved', by: PASTOR, now: T(5), settings: SEED_STATE })).store;
    s = ok(decide(s, { id: v2.id, decision: 'Approved', by: HEAD, now: T(6), settings: SEED_STATE })).store;
    const vs = versionsOf(s, v2);
    assert.deepEqual(vs.map((x) => [x.version, x.status]), [[2, 'Final'], [1, 'Superseded']]);
    assert.equal(vs[1].doc.figures[0].display, doc.figures[0].display, 'version 1 kept as it was');
  });

  it('returning needs a note; sending again keeps the version number', () => {
    let s: ReportStore = ok(submit(EMPTY_STORE, { doc, chain, by: SECRETARY, now: T(1) })).store;
    const id = s.submissions[0].id;
    assert.equal(decide(s, { id, decision: 'Returned', by: PASTOR, now: T(2), settings: SEED_STATE }).ok, false);
    s = ok(decide(s, { id, decision: 'Returned', by: PASTOR, now: T(2), note: 'Add the care counts.', settings: SEED_STATE })).store;
    assert.equal(s.submissions[0].status, 'Returned');
    assert.equal(submit(s, { doc, chain, by: SECRETARY, now: T(3) }).ok, true);
    s = ok(submit(s, { doc, chain, by: SECRETARY, now: T(3) })).store;
    assert.equal(s.submissions.length, 1, 'the returned copy is replaced');
    assert.equal(s.submissions[0].version, 1);
    assert.equal(s.submissions[0].status, 'Submitted');
    assert.equal(submit(s, { doc, chain, by: SECRETARY, now: T(4) }).ok, false, 'already waiting');
  });

  it('a branch report is sent for one branch only, and reports without a chain are not sent', () => {
    const all = buildReport('monthly-branch', ctxFor('u-asante'))!;
    assert.equal(submit(EMPTY_STORE, { doc: all, chain, by: GO, now: T(1) }).ok, false);
    const one = buildReport('monthly-branch', ctxFor('u-asante', { branch: 'branch-3' }))!;
    assert.equal(submit(EMPTY_STORE, { doc: one, chain, by: GO, now: T(1) }).ok, true);
    const other = buildReport('worship-attendance', ctxFor('u-osei'))!;
    assert.equal(submit(EMPTY_STORE, { doc: other, chain, by: SECRETARY, now: T(1) }).ok, false);
  });
});

describe('meeting actions', () => {
  it('each decision needs words, an owner and a date, and can be ticked off', () => {
    const base = { reportId: 'monthly-church', reportTitle: 'Monthly church report', period: 'Nov', createdBy: GO, createdAt: T(1) };
    assert.equal(addAction(EMPTY_STORE, { ...base, text: ' ', owner: PASTOR, due: '2026-12-31' }).ok, false);
    assert.equal(addAction(EMPTY_STORE, { ...base, text: 'Visit', owner: '', due: '2026-12-31' }).ok, false);
    const r = addAction(EMPTY_STORE, { ...base, text: ' Visit the 54 people ', owner: PASTOR, due: '2026-12-31' });
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.store.actions[0].text, 'Visit the 54 people');
    assert.equal(r.store.actions[0].done, false);
    assert.equal(toggleAction(r.store, r.id).actions[0].done, true);
  });
});

describe('leadership packs', () => {
  it('every pack builds with figures, tables and a summary', () => {
    for (const id of ['monday-summary', 'monthly-branch', 'monthly-church', 'quarterly-review', 'annual-report', 'sunday-review']) {
      const d = buildReport(id, ctxFor('u-asante'))!;
      assert.ok(d, id);
      assert.ok(d.figures.length >= 4 && d.tables.length >= 1 && d.summary.length >= 3, id);
    }
  });

  it('the Monday summary fits one page: one short table, no charts', () => {
    const d = buildReport('monday-summary', ctxFor('u-mensah-d'))!;
    assert.equal(d.def.onePage, true);
    assert.equal(d.charts.length, 0);
    assert.equal(d.tables.length, 1);
    assert.deepEqual(d.tables[0].rows.map((r) => r[0]), ['Ahodwo (Main)']);
    assert.ok(d.findings.length <= 3);
  });

  it('the monthly church report is for church wide leaders and lists decisions needed', () => {
    assert.equal(buildReport('monthly-church', ctxFor('u-mensah-d')), null);
    const d = buildReport('monthly-church', ctxFor('u-asante'))!;
    assert.ok(d.tables.find((t) => t.id === 'decisions')!.rows.length > 0);
    const branches = d.tables.find((t) => t.id === 'branches')!;
    assert.equal(branches.rows.length, 9);
    assert.ok(branches.rows.every((r) => r[6] !== 'best' && r[6] !== 'worst'));
  });

  it('reviews cover the quarter and the year month by month; the Sunday review shows duties on the day', () => {
    const q = buildReport('quarterly-review', ctxFor('u-asante'))!;
    assert.equal(q.period.from, resolvePeriod({ ...DEFAULT_FILTERS, period: 'this-quarter' }).from);
    assert.equal(q.tables.find((t) => t.id === 'trends')!.rows.length, 3);
    const y = buildReport('annual-report', ctxFor('u-asante'))!;
    assert.equal(y.tables.find((t) => t.id === 'trends')!.rows.length, 12);
    const s = buildReport('sunday-review', ctxFor('u-asante'))!;
    assert.ok(s.tables.find((t) => t.id === 'times')!.rows.length > 0);
    assert.ok(s.tables.find((t) => t.id === 'roster')!.rows.length > 0);
  });
});

describe('whole months', () => {
  it('a monthly report is sent for the 1st to the last day of one month', async () => {
    const { wholeMonth } = await import('../reportStore');
    assert.equal(wholeMonth('2026-11-01', '2026-11-30'), true);
    assert.equal(wholeMonth('2026-02-01', '2026-02-28'), true);
    assert.equal(wholeMonth('2026-11-01', '2026-11-29'), false);
    assert.equal(wholeMonth('2026-09-28', '2026-12-20'), false);
    const d = buildReport('monthly-branch', ctxFor('u-osei', { period: 'last-12-weeks' }), { periodChosen: true })!;
    assert.equal(submit(EMPTY_STORE, { doc: d, chain, by: SECRETARY, now: T(1) }).ok, false);
  });
});
