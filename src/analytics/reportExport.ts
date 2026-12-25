/** A report as an Excel workbook: Summary, one Data sheet per table, Findings and Definitions. */
import { MetricResult } from './service';
import { Cell, Col, periodText, ReportDoc } from './reports';
import { fmtStamp, NOW } from './time';
import { XBook, XCell, XSheet } from './xlsx';

const xcell = (c: Cell, col: Col): XCell => {
  if (c === null || c === undefined) return null;
  if (typeof c === 'string') return col.kind === 'date' ? { date: c } : c;
  if (col.kind === 'money') return { money: c / 100 };
  if (col.kind === 'pct') return { pct: c };
  return c;
};

const figureValue = (r: MetricResult): XCell => (r.state !== 'ok' || r.value === null ? null : r.def.unit === 'percent' ? { pct: r.value } : r.def.unit === 'ghs' ? { money: r.value / 100 } : r.value);

/** The workbook: Summary, one Data sheet per table, Findings and Definitions. */
export function reportWorkbook(doc: ReportDoc, church: string, comment: string): XBook {
  const exported = `Exported by ${doc.preparedBy} on ${fmtStamp(NOW)}. ${doc.def.confidentiality}.`;
  const summary: XSheet = {
    name: 'Summary',
    preamble: [
      [doc.def.title],
      [church],
      ['Question', doc.def.question],
      ['Branch', doc.branchLabel],
      ['Period', periodText(doc.period)],
      ['Filters used', doc.filtersUsed.join('; ')],
      ['Status', `${doc.status}, version ${doc.version}`],
      ['Prepared by', doc.preparedBy],
      ['Exported', fmtStamp(NOW)],
      ['Confidentiality', doc.def.confidentiality],
      [],
      ['Summary'],
      ...doc.summary.map((s) => [s]),
      ...(comment.trim() ? [[], ['Leader’s comment', comment.trim()]] : []),
      [],
    ],
    headers: ['Key figure', 'Value', 'As shown', 'Compared with', 'Change', 'Target', 'Target met'],
    rows: doc.figures.map((f) => [f.def.name, figureValue(f), f.display, f.compare?.state === 'ok' ? `${f.compare.display} (${f.compare.label})` : null, f.compare?.changeDisplay || null, f.target ? `${f.target.display}${f.target.proposed ? ' (proposed)' : ''}` : null, f.target ? (f.target.met === null ? null : f.target.met ? 'Yes' : 'No') : null]),
    widths: [34, 16, 26, 34, 12, 18, 12],
  };
  const data: XSheet[] = doc.tables.map((t, k) => ({
    name: k === 0 ? 'Data' : t.title,
    preamble: [[t.title], [exported]],
    headers: t.cols.map((c) => c.label),
    rows: [...t.rows.map((row) => row.map((c, i) => xcell(c, t.cols[i]))), ...(t.total ? [t.total.map((c, i) => (i === 0 ? c : xcell(c, t.cols[i])))] : [])],
  }));
  const findings: XSheet = { name: 'Findings', preamble: [['Findings and actions'], [exported]], headers: ['Finding', 'Action', 'Owner', 'Due'], rows: doc.findings.map((f) => [f.text, f.action, f.owner, { date: f.due }]), widths: [70, 50, 24, 14] };
  const defs: XSheet = {
    name: 'Definitions',
    preamble: [['Definitions and notes'], [exported]],
    headers: ['Measure or note', 'Definition', 'Formula', 'Source'],
    rows: [...doc.figures.map((f) => [f.def.name, f.def.definition, f.def.formula, f.def.source] as XCell[]), ...doc.notes.slice(doc.figures.length).map((n) => ['Note', n, null, null] as XCell[])],
    widths: [30, 80, 50, 30],
  };
  return { title: doc.def.title, creator: doc.preparedBy, created: NOW, sheets: [summary, ...data, findings, defs] };
}
