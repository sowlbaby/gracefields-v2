import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { INITIAL_ENTRIES, INITIAL_REPORTS } from '../../data/financeData';
import { userOf } from '../../settings/access';
import { activityRule } from '../../settings/processes';
import { SEED_STATE } from '../../settings/seed';
import { buildViewer } from '../access';
import { DEFAULT_FILTERS, Filters, resolvePeriod } from '../filters';
import { getDataset } from '../generate';
import { buildReport, fmtCell, REPORTS, reportsFor } from '../reports';
import { reportWorkbook } from '../reportExport';
import { computeMetric, Ctx } from '../service';
import { buildIndex, Index } from '../summaries';
import { buildXlsx, colName, crc32, excelDate, looksLikeFormula, sheetNames } from '../xlsx';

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
const MVP = REPORTS.filter((d) => d.built && d.category !== 'leadership' && d.id !== 'sunday-review').map((d) => d.id);
const giverNames = new Set(INITIAL_ENTRIES.map((e) => e.giverName).filter(Boolean) as string[]);

/** Reads files back out of a stored (uncompressed) zip. */
function unzip(bytes: Uint8Array): Record<string, string> {
  const out: Record<string, string> = {};
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dec = new TextDecoder();
  for (let at = 0; v.getUint32(at, true) === 0x04034b50; ) {
    const size = v.getUint32(at + 18, true);
    const nameLen = v.getUint16(at + 26, true);
    const name = dec.decode(bytes.subarray(at + 30, at + 30 + nameLen));
    const data = bytes.subarray(at + 30 + nameLen, at + 30 + nameLen + size);
    assert.equal(crc32(data), v.getUint32(at + 14, true), `crc ${name}`);
    out[name] = dec.decode(data);
    at += 30 + nameLen + size;
  }
  return out;
}

before(() => {
  idx = buildIndex(getDataset());
});

describe('report library', () => {
  it('every report in the library is ready, standard and further reports alike', () => {
    assert.deepEqual(MVP.slice(0, 13), ['membership-register', 'membership-growth', 'worship-attendance', 'group-attendance', 'absentees', 'visitors', 'follow-up', 'assimilation', 'branch-finance', 'service-time', 'reconciliation', 'event-performance', 'care-summary']);
    assert.equal(REPORTS.filter((x) => !x.built).length, 0);
    assert.equal(MVP.length, 28);
    for (const d of REPORTS.filter((x) => !x.built)) assert.equal(buildReport(d.id, ctxFor('u-asante')), null, d.id);
    for (const d of REPORTS) assert.ok(d.question.endsWith('?') && d.owner && d.frequency, d.id);
  });

  it('shows each role only the reports it may open', () => {
    assert.equal(reportsFor(ctxFor('u-agyemang')).length, 0);
    assert.equal(buildReport('worship-attendance', ctxFor('u-agyemang')), null);
    const treasurer = reportsFor(ctxFor('u-owusu-k')).filter((d) => d.built).map((d) => d.id);
    assert.ok(treasurer.includes('branch-finance') && !treasurer.includes('visitors'), treasurer.join());
    assert.equal(buildReport('visitors', ctxFor('u-owusu-k')), null);
  });
});

describe('every report', () => {
  for (const id of MVP) {
    it(`${id}: header, 3 to 5 summary sentences, figures, tables with totals, findings with owners`, () => {
      // The tithe summary is Treasury only.
      const user = REPORTS.find((d) => d.id === id)!.need === 'individual-giving' ? 'u-adjei-k' : 'u-asante';
      const doc = buildReport(id, ctxFor(user))!;
      assert.ok(doc, id);
      assert.equal(doc.status, 'Draft');
      assert.equal(doc.version, 1);
      assert.ok(doc.summary.length >= 3 && doc.summary.length <= 5, `${id} summary ${doc.summary.length}`);
      // Standard reports carry at least 4 key figures; users and access has the one that fits it.
      assert.ok(doc.figures.length >= (id === 'users-access' ? 1 : 4), `${id} figures`);
      assert.ok(doc.tables.length >= 1);
      for (const t of doc.tables) for (const row of t.rows) assert.equal(row.length, t.cols.length, `${id} ${t.id}`);
      for (const f of doc.findings) assert.ok(f.owner && f.due >= idx.ds.today, `${id} finding`);
      assert.ok(doc.notes.length >= doc.figures.length);
      assert.equal(doc.preparedBy, userOf(SEED_STATE, user)!.name);
    });
  }

  it('opens weekly reports with last week and monthly reports with last month', () => {
    assert.equal(buildReport('worship-attendance', ctxFor('u-asante'))!.period.from, resolvePeriod({ ...DEFAULT_FILTERS, period: 'last-week' }).from);
    assert.equal(buildReport('membership-growth', ctxFor('u-asante'))!.period.from, resolvePeriod({ ...DEFAULT_FILTERS, period: 'last-month' }).from);
    // A period picked in the filters wins.
    assert.equal(buildReport('worship-attendance', ctxFor('u-asante', { period: 'last-4-weeks' }), { periodChosen: true })!.period.from, resolvePeriod({ ...DEFAULT_FILTERS, period: 'last-4-weeks' }).from);
  });

  it('key figures match the analytics pages for the same period and branch', () => {
    for (const id of MVP) {
      for (const user of ['u-asante', 'u-mensah-d']) {
        const ctx = ctxFor(user);
        const doc = buildReport(id, ctx);
        if (!doc) continue;
        const pctx = ctxFor(user, { period: doc.def.period });
        for (const f of doc.figures) assert.equal(f.display, computeMetric(f.key, pctx).display, `${id} ${user} ${f.key}`);
      }
    }
  });

  it('table totals add up and agree with the key figures', () => {
    const ctx = ctxFor('u-asante');
    const fin = buildReport('branch-finance', ctx)!;
    const byBranch = fin.tables.find((t) => t.id === 'by-branch')!;
    assert.equal(byBranch.total![1], fin.figures[0].value, 'income');
    assert.equal(byBranch.total![2], fin.figures[1].value, 'expenses');
    assert.equal(byBranch.rows.reduce((n, r) => n + (r[1] as number), 0), byBranch.total![1]);
    const income = fin.tables.find((t) => t.id === 'income')!;
    assert.equal(income.total![1], fin.figures[0].value);
    const reg = buildReport('membership-register', ctx)!;
    assert.equal(reg.tables[0].total![1], reg.figures[0].value, 'members');
    const worship = buildReport('worship-attendance', ctx)!;
    assert.equal(worship.tables.find((t) => t.id === 'services')!.total![3], worship.figures[1].value, 'total attendance');
    const groups = buildReport('group-attendance', ctx)!;
    const g = groups.tables[0].total!;
    assert.equal(g[7], (g[5] as number) / (g[6] as number));
  });

  it('a missing service is a gap, never zero', () => {
    const doc = buildReport('worship-attendance', ctxFor('u-asante', { period: 'last-12-weeks' }), { periodChosen: true })!;
    const missing = doc.tables.find((t) => t.id === 'services')!.rows.filter((r) => r[4] === 'Not recorded');
    assert.ok(missing.length > 0);
    assert.ok(missing.every((r) => r[3] === null));
    assert.equal(fmtCell(null, 'count'), '·');
  });

  it('a Resident Pastor sees only their branch, and no report names a giver', () => {
    for (const id of MVP) {
      const doc = buildReport(id, ctxFor('u-mensah-d'));
      if (!doc) continue;
      assert.deepEqual(doc.branches, ['ahodwo'], id);
      for (const t of doc.tables) for (const row of t.rows) if (t.cols[1]?.label === 'Branch') assert.ok(row[1] === 'Ahodwo (Main)', `${id} ${t.id} ${row[1]}`);
    }
    for (const user of ['u-asante', 'u-mensah-d', 'u-adjei-k']) {
      const doc = buildReport('branch-finance', ctxFor(user))!;
      const cells = doc.tables.flatMap((t) => t.rows.flat()).filter((c): c is string => typeof c === 'string');
      assert.ok(!cells.some((c) => giverNames.has(c)), user);
    }
  });

  it('names appear only where the viewer may open people records', () => {
    const ctx = ctxFor('u-asante');
    const reg = buildReport('membership-register', ctx)!;
    assert.ok(reg.tables.some((t) => t.id === 'register'));
    const t = buildReport('membership-register', ctxFor('u-owusu-k'))!;
    const names = new Set(ctxFor('u-owusu-k').viewer.names.people);
    if (!names.size) assert.ok(!t.tables.some((x) => x.id === 'register'));
  });
});

describe('excel', () => {
  it('zip and helpers are correct', () => {
    assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
    assert.equal(excelDate('2026-12-24'), 46380);
    assert.equal(excelDate('1900-03-01'), 61);
    assert.deepEqual([0, 25, 26, 27, 701, 702].map(colName), ['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
    assert.deepEqual(sheetNames(['Data', 'data', 'A/B: [x]?', 'x'.repeat(40)]), ['Data', 'data 2', 'A B x', 'x'.repeat(31)]);
    assert.ok(looksLikeFormula('=HYPERLINK("x")') && looksLikeFormula('+1') && looksLikeFormula('@SUM') && !looksLikeFormula('Ama'));
  });

  it('writes real numbers and dates, frozen headers, filters, and keeps formula-like text as text', () => {
    const files = unzip(buildXlsx({ title: 'T', creator: 'Rev. Kwabena Asante', created: '2026-12-23T10:30:00Z', sheets: [{ name: 'Data', preamble: [['Title']], headers: ['Name', 'Amount', 'Date', 'Share'], rows: [['=cmd|calc', { money: 1234.5 }, { date: '2026-12-24' }, { pct: 0.25 }], ['Ama & Kofi <b>', 12, null, null]] }] }));
    for (const f of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'docProps/core.xml']) assert.ok(files[f], f);
    const sh = files['xl/worksheets/sheet1.xml'];
    assert.match(sh, /<pane ySplit="2" topLeftCell="A3"[^>]*state="frozen"/);
    assert.match(sh, /<autoFilter ref="A2:D4"\/>/);
    assert.match(sh, /<c r="A3" t="inlineStr" s="3"><is><t xml:space="preserve">=cmd\|calc<\/t>/);
    assert.ok(!sh.includes('<f>'), 'no formulas');
    assert.match(sh, /<c r="B3" s="5"><v>1234.5<\/v>/);
    assert.match(sh, /<c r="C3" s="2"><v>46380<\/v>/);
    assert.match(sh, /<c r="D3" s="4"><v>0.25<\/v>/);
    assert.ok(sh.includes('Ama &amp; Kofi &lt;b&gt;'));
    assert.match(files['docProps/core.xml'], /<dc:creator>Rev\. Kwabena Asante<\/dc:creator>/);
    assert.match(files['xl/workbook.xml'], /_xlnm\._FilterDatabase/);
  });

  it('a report workbook has Summary, Data, Findings and Definitions with the same figures', () => {
    const doc = buildReport('branch-finance', ctxFor('u-asante'))!;
    const book = reportWorkbook(doc, 'Gracefields Chapel', 'Well done, treasurers.');
    assert.deepEqual(book.sheets.map((s) => s.name).filter((n) => ['Summary', 'Data', 'Findings', 'Definitions'].includes(n)), ['Summary', 'Data', 'Findings', 'Definitions']);
    assert.equal(book.sheets.length, 3 + doc.tables.length);
    const summary = book.sheets[0];
    assert.deepEqual(summary.rows[0][1], { money: doc.figures[0].value! / 100 });
    assert.ok(summary.preamble!.some((r) => r[0] === 'Prepared by' && r[1] === 'Rev. Kwabena Asante'));
    assert.ok(summary.preamble!.some((r) => r[0] === 'Leader’s comment'));
    const data = book.sheets[1];
    assert.equal(data.rows.length, doc.tables[0].rows.length + 1);
    assert.deepEqual(data.rows.at(-1)![1], { money: (doc.tables[0].total![1] as number) / 100 });
    assert.ok(String(data.preamble![1][0]).startsWith('Exported by Rev. Kwabena Asante'));
    assert.doesNotThrow(() => buildXlsx(book));
  });
});
