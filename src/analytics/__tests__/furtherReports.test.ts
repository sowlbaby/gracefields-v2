import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { userOf } from '../../settings/access';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { buildViewer } from '../access';
import * as Y from '../explore4';
import * as Z from '../explore5';
import { DEFAULT_FILTERS, Filters, resolvePeriod } from '../filters';
import { getDataset } from '../generate';
import { buildReport, reportsFor } from '../reports';
import { computeMetric, Ctx } from '../service';
import { buildIndex, Index } from '../summaries';

let idx: Index;
const STALL = { first: 7, regular: 28, 'nmc-enrolled': 45, 'nmc-completed': 30, encounter: 14, 'passed-out': 21, department: 21 };
const ctxFor = (userId: string, f: Partial<Filters> = {}): Ctx => ({
  idx,
  state: SEED_STATE,
  viewer: buildViewer(SEED_STATE, userOf(SEED_STATE, userId)!),
  filters: { ...DEFAULT_FILTERS, ...f },
  settings: { targets: { 'insights.changePct': 10, 'insights.minPeople': 20 }, activity: activityRule(SEED_STATE), absentWorship: 2, stall: STALL },
  finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS },
});
const giverNames = new Set(INITIAL_ENTRIES.map((e) => e.giverName).filter(Boolean));

before(() => {
  idx = buildIndex(getDataset());
});

describe('further reports', () => {
  it('open only to the right people: tithes for Treasury, entry detail and users for church-wide leaders', () => {
    const ids = (u: string) => new Set(reportsFor(ctxFor(u)).map((d) => d.id));
    assert.ok(!ids('u-asante').has('tithe-summary') && ids('u-adjei-k').has('tithe-summary'));
    for (const id of ['tithe-summary', 'missing-receipts', 'remittances', 'users-access']) {
      assert.ok(!ids('u-mensah-d').has(id), `pastor lists ${id}`);
      assert.equal(buildReport(id, ctxFor('u-mensah-d')), null, `pastor opens ${id}`);
    }
    assert.ok(ids('u-owusu-k').has('missing-receipts'), 'branch treasurer sees their receipts');
    assert.equal(buildReport('birthdays', ctxFor('u-agyemang')), null, 'members have no analytics');
  });

  it('never names a giver, and hides giver counts under 5', () => {
    for (const id of ['tithe-summary', 'missing-receipts', 'remittances']) {
      const doc = buildReport(id, ctxFor('u-adjei-k', { period: 'last-12-weeks' }), { periodChosen: true })!;
      const cells = doc.tables.flatMap((t) => t.rows.flat()).filter((c): c is string => typeof c === 'string');
      assert.ok(!cells.some((c) => giverNames.has(c)), id);
    }
    const tithe = buildReport('tithe-summary', ctxFor('u-adjei-k'))!.tables[0];
    for (const r of tithe.rows) if (typeof r[3] === 'number') assert.ok(r[3] === 0 || r[3] >= 5, String(r));
    assert.notEqual(tithe.rows.filter((r) => r[3] === 'Fewer than 5').length, 1);
  });

  it('agree with the analytics figures for the same period', () => {
    const ctx = ctxFor('u-asante', { period: 'last-12-weeks' });
    const p = resolvePeriod(ctx.filters);
    const open = (id: string) => buildReport(id, ctx, { periodChosen: true })!;
    assert.equal(open('not-in-group').tables[0].total![2], computeMetric('people.notInGroup', ctx).value);
    assert.equal(open('missing-attendance').tables.find((t) => t.id === 'missing')!.rows.length, Z.unrecordedServices(ctx, p, ctx.viewer.branches).length);
    const bridge = Y.growthBridge(ctx, p, ctx.viewer.branches);
    assert.equal(open('new-members').tables[0].total![4], bridge.gains.filter((g) => g.key === 'joined' || g.key === 'returned').reduce((n, g) => n + g.value, 0));
    const moves = open('transfers').tables[0].total!;
    assert.equal(moves[1], moves[2], 'church-wide, every move out is a move in');
    assert.equal(open('inactive-groups').tables[0].total![2], computeMetric('groups.inactive', ctx).value);
    const vac = open('vacancies').tables[0].total![4];
    assert.equal(vac, computeMetric('groups.vacancies', ctx).value);
  });

  it('Bible study classes add up to the attendances taken by name', () => {
    const doc = buildReport('bible-study', ctxFor('u-asante', { period: 'last-12-weeks' }), { periodChosen: true })!;
    const t = doc.tables.find((x) => x.id === 'classes')!;
    assert.equal(t.rows.reduce((n, r) => n + (r[4] as number), 0), t.total![4]);
    assert.ok(t.rows.every((r) => r[2] !== null));
  });

  it('birthdays look 4 weeks ahead and never name a child', () => {
    const doc = buildReport('birthdays', ctxFor('u-asante'))!;
    const list = doc.tables.find((x) => x.id === 'coming')!;
    const today = idx.ds.today;
    for (const r of list.rows) assert.ok((r[0] as string) >= today && (r[0] as string) <= '2027-01-19', String(r[0]));
    assert.ok(list.rows.some((r) => r[2] === 'Child (name not shown)' && r[4] === null), 'children are listed without name or age');
    assert.equal(list.rows.length, doc.tables[0].total!.slice(1).reduce((n: number, v) => n + (v as number), 0));
  });

  it('users and access lists current roles only, with two step sign in', () => {
    const doc = buildReport('users-access', ctxFor('u-asante'))!;
    const users = doc.tables.find((x) => x.id === 'users')!;
    assert.ok(users.rows.length > 10);
    assert.ok(users.rows.every((r) => r[4] === 'Yes' || r[4] === 'No'));
  });
});
