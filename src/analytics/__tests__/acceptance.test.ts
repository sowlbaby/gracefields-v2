/**
 * Part 9 of the analytics spec: "done when these pass". One block per check, numbered the same.
 * Screen-level parts (dashboard, PDF, page addresses) are checked again in the browser suite.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { userOf } from '../../settings/access';
import { DEFAULT_CHAINS } from '../../settings/approvals';
import { BRANCH_IDS } from '../../settings/branches';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { BranchId } from '../../settings/types';
import { buildViewer } from '../access';
import { blankSpec, fieldsFor, runSpec, TOPIC_MAP } from '../builder';
import * as X from '../explore';
import * as Z from '../explore5';
import { DEFAULT_FILTERS, Filters, resolvePeriod } from '../filters';
import { getDataset } from '../generate';
import { analyse } from '../insights';
import { reportWorkbook } from '../reportExport';
import { buildReport, REPORTS, reportsFor } from '../reports';
import { decide, EMPTY_STORE, finalOf, submit } from '../reportStore';
import { METRICS } from '../registry';
import { isSuppressed } from '../rules';
import { computeMetric, Ctx } from '../service';
import { buildIndex, Index, sessionsIn } from '../summaries';
import { addDays } from '../time';

let idx: Index;
const SETTINGS = { targets: { 'insights.changePct': 10, 'insights.minPeople': 20, 'targets.followUp': 90, 'targets.reportsOnTime': 100 }, activity: activityRule(SEED_STATE), absentWorship: 2, stall: {} };
const ctxFor = (userId: string, f: Partial<Filters> = {}, over: Partial<Ctx> = {}): Ctx => ({
  idx,
  state: SEED_STATE,
  viewer: buildViewer(SEED_STATE, userOf(SEED_STATE, userId)!),
  filters: { ...DEFAULT_FILTERS, ...f },
  settings: SETTINGS,
  finance: { entries: INITIAL_ENTRIES, reports: INITIAL_REPORTS },
  ...over,
});
const ALL = [...BRANCH_IDS] as BranchId[];
const GO = 'u-asante';
const PASTOR = 'u-mensah-d';

before(() => {
  idx = buildIndex(getDataset());
});

describe('Part 9', () => {
  it('1. the same metric, period and branch gives the same value on the analytics page, report and Excel', () => {
    for (const branch of ['all', 'ahodwo', 'branch-3'] as const)
      for (const period of ['last-month', 'last-4-weeks'] as const) {
        const ctx = ctxFor(GO, { period, branch });
        const doc = buildReport('monthly-branch', ctx)!;
        const book = reportWorkbook(doc, 'Gracefields Chapel', '');
        for (const [k, f] of doc.figures.entries()) {
          const page = computeMetric(f.key, ctx, { period: doc.period });
          assert.equal(f.display, page.display, `${f.key} ${branch} ${period}`);
          assert.equal(book.sheets[0].rows[k][2], page.display, `excel ${f.key}`);
        }
      }
  });

  it('2. branch totals plus HQ equal the church total after transfers are removed', () => {
    for (const period of ['last-month', 'this-year'] as const) {
      const ctx = ctxFor(GO, { period });
      const doc = buildReport('church-performance', ctx)!;
      const t = doc.tables.find((x) => x.id === 'consolidated')!;
      const sum = t.rows.reduce((n, r) => n + (r[4] as number), 0);
      assert.equal(t.total![4], sum);
      assert.equal(sum, computeMetric('finance.income', ctx, { period: doc.period }).value);
      const p = doc.period;
      const inPeriod = INITIAL_ENTRIES.filter((e) => e.date >= p.from && e.date <= p.to);
      assert.ok(inPeriod.some((e) => e.type === 'Transfer'), 'the sample has transfers in the period');
      const withTransfers = inPeriod.filter((e) => e.status === 'Posted' && (e.type === 'Income' || (e.type === 'Transfer' && e.direction === 'in'))).reduce((n, e) => n + e.amount, 0);
      assert.ok(withTransfers > sum, 'transfers would have counted twice');
    }
  });

  it('3. a missing service appears as a gap, not zero', () => {
    const p = resolvePeriod({ period: 'last-12-weeks' });
    const series = X.attendanceSeries(ctxFor(GO), ['branch-6'], p.from, p.to, 'sunday');
    const gap = series.find((pt) => pt.missing.includes('branch-6'))!;
    assert.equal(gap.value, null);
    const doc = buildReport('worship-attendance', ctxFor(GO, { branch: 'branch-6', period: 'last-12-weeks' }))!;
    assert.ok(JSON.stringify(doc.tables).includes('Not recorded'));
    assert.ok(!doc.charts.some((c) => c.kind === 'line' && c.series.some((s) => s.points.some((x) => x.date === gap.date && x.value === 0))));
  });

  it('4. someone in Bible study and the main service counts once in unique people', () => {
    const day = [...idx.days.values()].find((d) => d.byType['bible-study']?.individual && d.byType.sunday?.individual)!;
    assert.ok(day.uniquePeople < day.byType.sunday!.individual + day.byType['bible-study']!.individual);
    const ctx = ctxFor(GO, { period: 'last-4-weeks', branch: 'ahodwo' });
    const p = resolvePeriod(ctx.filters);
    const named = sessionsIn(idx, ['ahodwo'], p.from, p.to).filter((s) => s.recorded && s.mode === 'individual');
    assert.equal(computeMetric('attendance.uniquePeople', ctx).value, new Set(named.flatMap((s) => Array.from(s.present))).size);
  });

  it('5. last week’s visitors are not in the second visit rate', () => {
    const ctx = ctxFor(GO, { period: 'last-12-weeks' });
    const before = computeMetric('visitors.secondVisit', ctx);
    const lastWeek = resolvePeriod({ period: 'last-week' });
    const recent = idx.ds.visitors.filter((v) => v.firstVisit >= lastWeek.from && v.firstVisit <= lastWeek.to);
    assert.ok(recent.length > 0, 'the sample has visitors last week');
    // Give every one of last week's visitors a second visit: the rate must not move.
    const visitors = idx.ds.visitors.map((v) => (recent.includes(v) ? { ...v, visits: [v.firstVisit, addDays(v.firstVisit, 2)] } : v));
    const after = computeMetric('visitors.secondVisit', ctxFor(GO, { period: 'last-12-weeks' }, { idx: { ...idx, ds: { ...idx.ds, visitors } } }));
    assert.deepEqual([after.num, after.den, after.value], [before.num, before.den, before.value]);
  });

  it('6. a Resident Pastor cannot see individual giving anywhere, including exports and the builder', () => {
    const ctx = ctxFor(PASTOR);
    assert.equal(ctx.viewer.individualGiving, false);
    for (const k of METRICS.filter((m) => m.resource === 'finance.individual').map((m) => m.key)) assert.notEqual(computeMetric(k, ctx).state, 'ok', k);
    assert.ok(!fieldsFor(ctx.viewer, TOPIC_MAP.income).some((f) => f.need === 'individual-giving'));
    const out = runSpec(ctx, { ...blankSpec('income'), fields: ['giver', 'category'], measure: 'amount' })!;
    assert.equal(out.needsGroup, true, 'single gifts are not listed');
    assert.ok(!JSON.stringify(runSpec(ctx, { ...blankSpec('income'), group: 'giver', measure: 'amount' })?.cols ?? []).includes('Giver'));
    const giverWords = /giver|tithe payer|gift by|named giving/i;
    for (const d of reportsFor(ctx).filter((r) => r.built)) {
      const doc = buildReport(d.id, ctx);
      if (!doc) continue;
      for (const t of doc.tables) assert.ok(!t.cols.some((c) => giverWords.test(c.label)), `${d.id}: ${t.title}`);
      const book = reportWorkbook(doc, 'Gracefields Chapel', '');
      for (const sh of book.sheets) assert.ok(!(sh.rows[0] ?? []).some((c) => typeof c === 'string' && /^Giver/i.test(c)), `${d.id} excel ${sh.name}`);
    }
  });

  it('7. a figure for fewer than 5 people cannot be found by switching filters', () => {
    const tried: string[] = [];
    const counts = METRICS.filter((m) => m.sensitive && (m.unit === 'count' || m.unit === 'people')).map((m) => m.key);
    for (const key of counts)
      for (const period of ['last-week', 'last-4-weeks', 'last-month', 'last-12-weeks'] as const) {
        const user = key.startsWith('finance') ? 'u-adjei-k' : GO;
        const val = (f: Partial<Filters>) => { const r = computeMetric(key, ctxFor(user, { period, ...f })); return r.state === 'ok' ? r.value : null; };
        const total = val({});
        const parts = ALL.map((b) => val({ branch: b }));
        for (const v of [total, ...parts]) if (v !== null) assert.ok(!isSuppressed(v), `${key} ${period} shows ${v}`);
        // All branches minus the others must never reveal a hidden branch.
        const hidden = parts.filter((v) => v === null).length;
        if (total !== null && hidden === 1) {
          const rest = total - parts.reduce<number>((n, v) => n + (v ?? 0), 0);
          assert.ok(!isSuppressed(rest), `${key} ${period}: one hidden branch is ${rest} by subtraction`);
        }
        for (const [f, values] of [['gender', ['M', 'F']], ['status', ['Active', 'At risk', 'Inactive']], ['category', ['member', 'visitor']]] as const)
          for (const v of values) {
            const narrowed = val({ [f]: v });
            if (total !== null && narrowed !== null) assert.ok(!isSuppressed(total - narrowed), `${key} ${period} ${f}=${v}: ${total} − ${narrowed}`);
          }
        tried.push(`${key}/${period}`);
      }
    assert.ok(tried.length >= 12);

    // The Care page and care reports count records themselves: the same must hold there.
    for (const period of ['last-week', 'last-month', 'last-12-weeks'] as const) {
      const ctx = ctxFor(GO, { period });
      const p = resolvePeriod(ctx.filters);
      for (const pick of ['open', 'opened'] as const) {
        const whole = Z.careCounts(ctx, p, ALL)[pick];
        const each = ALL.map((b) => Z.careCounts(ctx, p, [b])[pick]);
        for (const v of [whole, ...each]) if (v !== null) assert.ok(!isSuppressed(v), `care ${pick} ${period} shows ${v}`);
        if (whole !== null && each.filter((v) => v === null).length === 1) assert.ok(!isSuppressed(whole - each.reduce<number>((n, v) => n + (v ?? 0), 0)), `care ${pick} ${period} by subtraction`);
        const types = new Set(Z.careTypesGuarded(ctx, p, ALL, pick).map((t) => t.key));
        for (const type of types) {
          const at = (bs: BranchId[]) => Z.careTypesGuarded(ctx, p, bs, pick).find((t) => t.key === type);
          const all = at(ALL);
          const per = ALL.map((b) => at([b]));
          for (const t of [all, ...per]) if (t && !t.hidden) assert.ok(!isSuppressed(t.value), `${type} ${period} shows ${t.value}`);
          if (all && !all.hidden && per.filter((t) => t?.hidden).length === 1) {
            const rest = all.value - per.reduce((n, t) => n + (t && !t.hidden ? t.value : 0), 0);
            assert.ok(!isSuppressed(rest), `${type} ${period}: hidden branch is ${rest} by subtraction`);
          }
        }
      }
    }
  });

  it('7b. the report builder: filtering to a branch or leaving one out never reveals a small care count', () => {
    const ctx = ctxFor(GO, { period: 'last-month' });
    const names = ['Ahodwo (Main)', ...ALL.slice(1).map((b) => `Branch ${b.split('-')[1]}`)];
    const cells = (values?: string[]) => {
      const out = runSpec(ctx, { ...blankSpec('care'), period: 'last-month', group: 'type', total: true, filters: values ? [{ field: 'branch', values }] : [] })!;
      return { rows: new Map(out.rows.map((r) => [r[0] as string, r[1]])), total: out.total![1], hidden: out.countHidden };
    };
    const wide = cells();
    for (const n of names) {
      for (const view of [cells([n]), cells(names.filter((x) => x !== n))]) {
        for (const [type, v] of view.rows) {
          if (typeof v === 'number') assert.ok(!isSuppressed(v), `${n} ${type} shows ${v}`);
          const w = wide.rows.get(type);
          if (typeof v === 'number' && typeof w === 'number') assert.ok(!isSuppressed(w - v), `${type}: ${w} − ${v} with ${n}`);
        }
        if (typeof view.total === 'number') assert.ok(!isSuppressed(view.total) && !isSuppressed((wide.total as number) - view.total), `total ${view.total} with ${n}`);
      }
    }
  });

  it('8. the Branch 3 fall is explained with parts that add up; Branch 6 shows a data warning instead', () => {
    const all = analyse(ctxFor(GO));
    const b3 = all.find((i) => i.id === 'change:branch-3')!;
    assert.match(b3.finding, /Branch 3 fell \d+%/);
    const num = (s: string) => Number(s.replace('−', '-').replace(/[+,]/g, ''));
    const parts = b3.method.parts!.map((x) => num(x.value));
    const total = num(b3.method.total!.match(/([−+]?[\d,]+) a Sunday/)![1]);
    assert.ok(parts.length >= 2);
    assert.equal(parts.reduce((n, x) => n + x, 0), total);
    assert.equal(total, Math.round(b3.finding.match(/\(([\d,]+) to ([\d,]+) a Sunday/)!.slice(1).map(Number).reduce((a, b) => b - a)));
    assert.ok(all.some((i) => i.id === 'data:branch-6'));
    assert.ok(!all.some((i) => i.id === 'change:branch-6'));
  });

  it('9. a final report does not change after a later correction', () => {
    const chain = DEFAULT_CHAINS.find((c) => c.id === 'branch-report')!;
    const doc = buildReport('monthly-branch', ctxFor('u-osei'))!;
    const ok = <T extends { ok: boolean }>(r: T) => { assert.ok(r.ok); return r as T & { ok: true; store: typeof EMPTY_STORE }; };
    let s = ok(submit(EMPTY_STORE, { doc, chain, by: 'Abena Osei', now: '2026-12-24T09:01:00Z' })).store;
    const id = s.submissions[0].id;
    s = ok(decide(s, { id, decision: 'Approved', by: 'Rev. Daniel Mensah', now: '2026-12-24T09:02:00Z', settings: SEED_STATE })).store;
    s = ok(decide(s, { id, decision: 'Approved', by: 'Mrs. Joyce Badu', now: '2026-12-24T09:03:00Z', settings: SEED_STATE })).store;
    const final = JSON.stringify(finalOf(s, s.submissions[0])!.doc);
    // A later correction to the records gives a different live report, sent as version 2.
    const entries = INITIAL_ENTRIES.map((e, k) => (k === INITIAL_ENTRIES.findIndex((x) => x.ledgerId === 'ahodwo' && x.type === 'Income' && x.date >= doc.period.from && x.date <= doc.period.to) ? { ...e, amount: e.amount + 50000 } : e));
    const later = buildReport('monthly-branch', ctxFor('u-osei', {}, { finance: { entries, reports: INITIAL_REPORTS } }))!;
    assert.notEqual(JSON.stringify(later.figures), JSON.stringify(doc.figures));
    s = ok(submit(s, { doc: later, chain, by: 'Abena Osei', now: '2026-12-24T09:04:00Z', correctionNote: 'One offering was entered short.' })).store;
    const v1 = s.submissions.find((x) => x.id === id)!;
    assert.equal(JSON.stringify(v1.doc), final, 'version 1 is unchanged');
  });

  it('10. formulas, permissions and insight rules have automated tests', () => {
    const dir = fileURLToPath(new URL('.', import.meta.url));
    const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts'));
    const body = files.map((f) => readFileSync(dir + f, 'utf8')).join('\n');
    const count = (re: RegExp) => (body.match(re) ?? []).length;
    assert.ok(count(/\bit\(/g) >= 100, 'at least 100 tests');
    for (const area of ["describe('rules'", "describe('access'", "describe('change, contribution and drivers'", "describe('early warning'", "describe('registry'", "describe('finance'", "describe('report builder'"]) assert.ok(body.includes(area), area);
    assert.ok(REPORTS.filter((r) => r.built).length >= 14);
  });
});
