import { Component, createContext, ErrorInfo, ReactElement, ReactNode, useContext, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Area, Bar, BarChart, CartesianGrid, Cell as BarCell, ComposedChart, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { AlertTriangle, ArrowRight, Download, RotateCcw, Sparkles, Table2, UserRound, Users } from 'lucide-react';
import { Modal } from '../ui';
import { Viewer } from '../../analytics/access';
import { Index } from '../../analytics/summaries';
import { SpecialDay, specialBetween } from '../../analytics/specialDays';
import { dayNumber, fmtDay, fmtShortDay, fromDayNumber } from '../../analytics/time';
import { fmtCount, fmtPct } from '../../analytics/rules';
import { MetricResult } from '../../analytics/service';
import { scopeName } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import { MetricTile } from './AnalyticsUi';
import { accentAt, BRAND, colorAt } from './palette';

/* ---------------- downloads ---------------- */

export type Cell = string | number | null;

/** Text that a spreadsheet would run as a formula is prefixed with ' so it stays text. */
export const safeCell = (v: Cell) => {
  if (v === null) return '';
  if (typeof v === 'number') return String(v);
  const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export function downloadCsv(name: string, headers: string[], rows: Cell[][]) {
  const csv = [headers, ...rows].map((r) => r.map(safeCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name.replace(/[^\w-]+/g, '-').toLowerCase()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ---------------- card boundary: one failing card never breaks the page ---------------- */

export class CardBoundary extends Component<{ title: string; children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : 'Something went wrong' };
  }
  componentDidCatch(e: unknown, info: ErrorInfo) {
    console.warn('Analytics card failed', this.props.title, e, info.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section role="alert" className="rounded-2xl border border-[#D3D8E0] bg-white p-6">
        <p className="flex items-center gap-2 text-[14px] font-bold text-[#1B2A4E]">
          <AlertTriangle className="h-4 w-4 text-[#A23B2C]" aria-hidden="true" />
          {this.props.title} could not be worked out
        </p>
        <p className="mt-1 text-[13px] text-[#5C636B]">The rest of the page is not affected.</p>
        <button type="button" onClick={() => this.setState({ error: null })} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#D3D8E0] px-3 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Try again
        </button>
      </section>
    );
  }
}

/* ---------------- page pieces ---------------- */

export function KeyMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[#CFE3A0] bg-gradient-to-r from-[#F1F8E0] via-white to-[#E8EEFA] px-6 py-5" style={{ borderLeft: `6px solid ${BRAND.lime}` }}>
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E]" aria-hidden="true">
        <Sparkles className="h-4 w-4" />
      </span>
      <p data-key-message className="text-[17px] font-semibold leading-snug text-[#1B2A4E]">
        {children}
      </p>
    </div>
  );
}

/** The place under the hero where KPI cards float, as on the other modules. Set by the layout. */
export const KpiSlotContext = createContext<HTMLElement | null>(null);

export function KpiRow({ results, search }: { results: MetricResult[]; search: string }) {
  const slot = useContext(KpiSlotContext);
  const row = (
    <div data-kpi-row className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {results.slice(0, 4).map((r, i) => (
        <CardBoundary key={r.key} title={r.def.name}>
          <MetricTile r={r} search={search} accent={accentAt(i)} />
        </CardBoundary>
      ))}
    </div>
  );
  return slot ? createPortal(row, slot) : row;
}

/* ---------------- chart card ---------------- */

export interface TableSpec {
  headers: string[];
  rows: Cell[][];
}

interface ChartCardProps {
  /** States the finding, e.g. "Sunday attendance rose 4% in 12 weeks". */
  title: string;
  unit: string;
  period: string;
  metricKey?: string;
  tab?: string;
  search: string;
  table: TableSpec;
  /** Plain text summary for screen readers and "View as table". */
  summary: string;
  children: ReactNode;
  note?: ReactNode;
  className?: string;
  /** Colour of the bar beside the title. */
  accent?: string;
}

export function ChartCard({ title, unit, period, metricKey, tab, search, table, summary, children, note, className = '', accent = BRAND.blue }: ChartCardProps) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  const how = metricKey && tab ? `/analytics/${tab}/definitions${search}${search ? '&' : '?'}focus=${metricKey}` : null;
  return (
    <CardBoundary title={title}>
      <section aria-labelledby={`${id}-t`} className={`min-w-0 rounded-2xl border border-[#D3D8E0] bg-white p-6 ${className}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 gap-3">
            <span className="mt-0.5 w-1.5 shrink-0 self-stretch rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" />
            <div className="min-w-0">
              <h2 id={`${id}-t`} className="text-[16px] font-bold text-[#1B2A4E]">{title}</h2>
              <p className="mt-0.5 text-[12.5px] text-[#5C636B]">
                {unit} · <span className="font-semibold text-[#2B4373]">{period}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#D3D8E0] px-2.5 text-[12px] font-bold text-[#1B2A4E] hover:border-[#A6CE39] hover:bg-[#F7FBEC]">
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              {asTable ? 'View as chart' : 'View as table'}
            </button>
            <button type="button" onClick={() => downloadCsv(`${title} ${period}`, table.headers, table.rows)} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#D3D8E0] px-2.5 text-[12px] font-bold text-[#1B2A4E] hover:border-[#A6CE39] hover:bg-[#F7FBEC]">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download
            </button>
          </div>
        </div>
        <p className="sr-only">{summary}</p>
        <div className="mt-4">{asTable ? <PlainTable table={table} caption={summary} /> : children}</div>
        {note && <div className="mt-3 text-[12.5px] text-[#5C636B]">{note}</div>}
        {how && (
          <Link to={how} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline">
            How is this calculated?
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </section>
    </CardBoundary>
  );
}

function PlainTable({ table, caption }: { table: TableSpec; caption: string }) {
  return (
    <div className="max-h-[360px] overflow-auto rounded-[12px] border border-[#E6E9EF]">
      <table className="w-full text-left text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-[#E8EEFA]">
          <tr>{table.headers.map((h) => <th key={h} scope="col" className="px-3 py-2 font-bold text-[#363F48]">{h}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i} className="border-t border-[#EEF0F4]">
              {r.map((c, k) => <td key={k} className={`px-3 py-1.5 ${typeof c === 'number' ? 'tabular-nums' : ''}`}>{c === null ? 'Not recorded' : typeof c === 'number' ? fmtCount(c) : c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- time chart ---------------- */

export interface TimeSeries {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: { date: string; value: number | null; missing?: BranchId[] }[];
}

const SPECIAL_COLOR: Record<string, string> = { easter: '#2F7D4F', 'good-friday': '#5C636B', christmas: '#A23B2C', 'watch-night': '#2B4373', camp: '#945B12', koinonia: '#B6BDC7' };

/** Lines over time. Missing services leave a gap; special days are marked and named. */
function Fit({ fixed, children }: { fixed: boolean; children: ReactElement }) {
  return fixed ? children : <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>;
}

/** `fixedWidth` draws at a set size that CSS scales, for reports that print (a responsive chart can measure 0 while printing). */
export function TimeChart({ series, height = 280, unit, showSpecial = true, fixedWidth }: { series: TimeSeries[]; height?: number; unit: string; showSpecial?: boolean; fixedWidth?: number }) {
  const data = useMemo(() => {
    const byDay = new Map<number, Record<string, number | null | string | BranchId[]>>();
    for (const s of series)
      for (const p of s.points) {
        const x = dayNumber(p.date);
        const row = byDay.get(x) ?? { x };
        row[s.key] = p.value;
        if (p.missing?.length) row[`${s.key}__missing`] = p.missing;
        byDay.set(x, row);
      }
    return [...byDay.values()].sort((a, b) => (a.x as number) - (b.x as number));
  }, [series]);
  // Wide enough for the longest label, so large figures such as cedis are not cut off.
  const axisWidth = Math.max(40, fmtCount(Math.max(0, ...series.flatMap((x) => x.points.map((p) => p.value ?? 0)))).length * 7.5 + 14);
  // Each line gets only its own dates, so it breaks where a service was not recorded (null)
  // and not on days that service never happens.
  const own = useMemo(() => series.map((s) => s.points.map((p) => ({ x: dayNumber(p.date), [s.key]: p.value, [`${s.key}__missing`]: p.missing?.length ? p.missing : undefined }))), [series]);
  if (!data.length) return <p className="py-10 text-center text-[13px] text-[#5C636B]">No data in this period.</p>;
  const from = fromDayNumber(data[0].x as number);
  const to = fromDayNumber(data[data.length - 1].x as number);
  const specials: SpecialDay[] = showSpecial ? specialBetween(from, to) : [];
  // Days close together share one label (Good Friday and Easter, Christmas and Watch Night).
  const labels = new Map<string, string>();
  let lead: SpecialDay | null = null;
  for (const d of specials.filter((x) => x.kind !== 'koinonia' && !x.end)) {
    if (lead && dayNumber(d.date) - dayNumber(lead.date) <= 10) labels.set(lead.date + lead.name, `${labels.get(lead.date + lead.name)} · ${d.name}`);
    else {
      lead = d;
      labels.set(d.date + d.name, d.name);
    }
  }
  const ticks = data.filter((_, i) => i % Math.max(1, Math.ceil(data.length / 8)) === 0).map((d) => d.x as number);
  return (
    <div>
      <div style={fixedWidth ? undefined : { height }} className="w-full">
        <Fit fixed={!!fixedWidth}>
          <ComposedChart data={data} {...(fixedWidth ? { width: fixedWidth, height } : {})} margin={{ top: 18, right: 12, left: 0, bottom: 0 }}>
            <defs>
              {series.map((s) => (
                <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke="#EEF0F4" vertical={false} />
            <XAxis dataKey="x" type="number" domain={['dataMin', 'dataMax']} ticks={ticks} tickFormatter={(x) => fmtShortDay(fromDayNumber(x))} tick={{ fontSize: 11.5, fill: '#5C636B' }} stroke="#D3D8E0" />
            <YAxis domain={[0, 'auto']} tick={{ fontSize: 11.5, fill: '#5C636B' }} stroke="#D3D8E0" width={axisWidth} tickFormatter={(v) => fmtCount(v)} />
            {specials.map((d) =>
              d.end ? (
                <ReferenceArea key={d.date} x1={dayNumber(d.date)} x2={dayNumber(d.end)} fill="#F0A23B" fillOpacity={0.12} label={{ value: d.name, position: 'insideTop', fontSize: 11, fill: '#6B4410' }} />
              ) : (
                <ReferenceLine key={d.date + d.name} x={dayNumber(d.date)} stroke={SPECIAL_COLOR[d.kind]} strokeDasharray={d.kind === 'koinonia' ? '2 4' : '4 3'} label={labels.has(d.date + d.name) ? { value: labels.get(d.date + d.name), position: 'insideTopLeft', fontSize: 11, fill: SPECIAL_COLOR[d.kind] } : undefined} />
              ),
            )}
            <Tooltip content={<TimeTip series={series} unit={unit} />} />
            {series.length <= 2 && series.map((s, k) => <Area key={`a-${s.key}`} data={own[k]} dataKey={s.key} stroke="none" fill={`url(#fill-${s.key})`} connectNulls={false} isAnimationActive={false} tooltipType="none" legendType="none" />)}
            {series.map((s, k) => (
              <Line
                key={s.key}
                data={own[k]}
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2.5}
                strokeDasharray={s.dashed ? '6 4' : undefined}
                connectNulls={false}
                isAnimationActive={false}
                dot={(props: { cx?: number; cy?: number; payload?: Record<string, unknown>; index?: number }) => {
                  const missing = props.payload?.[`${s.key}__missing`];
                  if (!missing || props.cx === undefined || props.cy === undefined || props.payload?.[s.key] == null) return <g key={props.index} />;
                  // Hollow point: some branches did not record this service.
                  return <circle key={props.index} cx={props.cx} cy={props.cy} r={4} fill="#fff" stroke={s.color} strokeWidth={2} />;
                }}
              />
            ))}
          </ComposedChart>
        </Fit>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#5C636B]">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden="true"><line x1="0" y1="3" x2="18" y2="3" stroke={s.color} strokeWidth="2" strokeDasharray={s.dashed ? '5 3' : undefined} /></svg>
            {s.label}
          </span>
        ))}
        {series.some((s) => s.points.some((p) => p.missing?.length && p.value !== null)) && <span>Hollow point: some branches did not record</span>}
        {series.some((s) => s.points.some((p) => p.value === null)) && <span>Gap: not recorded anywhere</span>}
        {specials.some((d) => d.kind === 'koinonia') && <span>Dotted lines: Koinonia Sundays</span>}
      </div>
    </div>
  );
}

function TimeTip({ active, payload, label, series, unit }: { active?: boolean; payload?: { dataKey: string; value: number | null; payload: Record<string, unknown> }[]; label?: number; series: TimeSeries[]; unit: string }) {
  if (!active || label === undefined) return null;
  const date = fromDayNumber(label);
  void payload;
  const specials = specialBetween(date, date);
  return (
    <div className="rounded-[12px] border border-[#C3CCD9] bg-white px-3 py-2 text-[12.5px] text-[#1B2A4E] shadow-sm">
      <p className="font-bold">{fmtDay(date)}{specials.length ? ` · ${specials.map((s) => s.name).join(', ')}` : ''}</p>
      {series.map((s) => {
        const pt = s.points.find((p) => p.date === date);
        if (!pt) return null;
        const v = pt.value;
        const missing = pt.missing;
        return (
          <p key={s.key}>
            {s.label}: <span className="font-bold tabular-nums">{v == null ? 'Not recorded' : `${fmtCount(v)} ${unit}`}</span>
            {missing?.length ? <span className="block text-[11.5px] text-[#6B4410]">Not recorded at {missing.map(scopeName).join(', ')}</span> : null}
          </p>
        );
      })}
    </div>
  );
}

/* ---------------- horizontal bars ---------------- */

export interface BarItem {
  key: string;
  label: string;
  value: number;
  display?: string;
  sub?: string;
  onOpen?: () => void;
}

/** Horizontal bars from zero with direct labels. Bars with people behind them open the list. */
/* ---------------- growth bridge ---------------- */

export interface BridgeStep {
  label: string;
  value: number;
  kind: 'gain' | 'loss';
  onOpen?: () => void;
}

/** An axis label broken onto two lines at the first space, so long names do not run together. */
function WrappedTick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const words = String(payload?.value ?? '').split(' ');
  const lines = words.length > 1 ? [words[0], words.slice(1).join(' ')] : words;
  return (
    <text x={x} y={(y ?? 0) + 4} textAnchor="middle" fontSize={11} fill="#5C636B">
      {lines.map((l, k) => <tspan key={k} x={x} dy={k ? 13 : 9}>{l}</tspan>)}
    </text>
  );
}

/**
 * Start and end as numbers, and between them each gain rising and each loss falling from zero on
 * one scale, so a small change is never hidden by the size of the totals.
 */
export function GrowthBridge({ start, end, steps, startLabel, endLabel, height = 260 }: { start: number; end: number; steps: BridgeStep[]; startLabel: string; endLabel: string; height?: number }) {
  const data = steps.map((st) => ({ label: st.label, v: st.kind === 'gain' ? st.value : -st.value, kind: st.kind }));
  const net = end - start;
  const tile = (label: string, value: number) => (
    <div className="flex min-w-[110px] flex-col justify-center rounded-[14px] bg-[#E8EEFA] px-4 py-3 text-center">
      <span className="text-[24px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{fmtCount(value)}</span>
      <span className="mt-1 text-[12px] font-semibold text-[#2B4373]">{label}</span>
    </div>
  );
  return (
    <div>
      <div className="flex flex-col items-stretch gap-3 sm:flex-row">
        {tile(startLabel, start)}
        <div className="min-w-0 flex-1" style={{ height }} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 18, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="#EEF0F4" vertical={false} />
              <XAxis dataKey="label" tick={<WrappedTick />} interval={0} tickLine={false} axisLine={false} height={40} />
              <YAxis tick={{ fontSize: 11, fill: '#5C636B' }} width={40} tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtCount(Math.abs(v))} />
              <ReferenceLine y={0} stroke="#8A919A" />
              <Tooltip cursor={{ fill: '#F4F6FA' }} formatter={(v) => [fmtCount(Math.abs(Number(v))), Number(v) >= 0 ? 'Gained' : 'Lost']} labelStyle={{ fontWeight: 700, color: '#1B2A4E' }} />
              <Bar dataKey="v" isAnimationActive={false} label={{ position: 'top', fontSize: 11, fill: '#363F48', formatter: (v: unknown) => fmtCount(Math.abs(Number(v))) }}>
                {data.map((d) => <BarCell key={d.label} fill={d.kind === 'gain' ? '#3BA776' : BRAND.coral} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {tile(endLabel, end)}
      </div>
      <p className="mt-2 text-[12.5px] text-[#363F48]">
        <span className="mr-3 inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#3BA776]" />Gained</span>
        <span className="mr-3 inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: BRAND.coral }} />Lost</span>
        <span className="font-semibold">
          {fmtCount(start)} {net >= 0 ? '+' : '−'} {fmtCount(Math.abs(net))} = {fmtCount(end)}
        </span>
      </p>
      {steps.some((st) => st.onOpen && st.value > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {steps.filter((st) => st.onOpen && st.value > 0).map((st) => (
            <button key={st.label} type="button" onClick={st.onOpen} className="inline-flex h-8 items-center gap-1 rounded-full border border-[#D3D8E0] px-3 text-[12px] font-bold text-[#1B2A4E] hover:border-[#A6CE39] hover:bg-[#F7FBEC]">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {st.label} ({fmtCount(st.value)})
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- scatter ---------------- */

export interface ScatterPoint {
  x: number;
  y: number;
  label: string;
  group: string;
}

/** One dot per item, coloured by group, with a legend and tooltip naming each dot. */
export function ScatterPlot({ points, xLabel, yLabel, yPercent = false, height = 300 }: { points: ScatterPoint[]; xLabel: string; yLabel: string; yPercent?: boolean; height?: number }) {
  const groups = [...new Set(points.map((p) => p.group))];
  return (
    <div>
      <div style={{ height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 12, right: 12, left: 0, bottom: 18 }}>
            <CartesianGrid stroke="#EEF0F4" />
            <XAxis type="number" dataKey="x" name={xLabel} tick={{ fontSize: 11, fill: '#5C636B' }} label={{ value: xLabel, position: 'insideBottom', offset: -10, fontSize: 11, fill: '#5C636B' }} domain={[0, 'auto']} />
            <YAxis type="number" dataKey="y" name={yLabel} tick={{ fontSize: 11, fill: '#5C636B' }} width={48} domain={yPercent ? [0, 1] : [0, 'auto']} tickFormatter={(v: number) => (yPercent ? fmtPct(v) : fmtCount(v))} />
            <ZAxis range={[46, 46]} />
            <Tooltip
              cursor={{ strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                const pt = active && payload?.[0]?.payload as ScatterPoint | undefined;
                if (!pt) return null;
                return (
                  <div className="rounded-[10px] border border-[#D3D8E0] bg-white px-3 py-2 text-[12px] shadow-sm">
                    <p className="font-bold text-[#1B2A4E]">{pt.label}</p>
                    <p className="text-[#363F48]">{xLabel}: {fmtCount(pt.x)}</p>
                    <p className="text-[#363F48]">{yLabel}: {yPercent ? fmtPct(pt.y) : fmtCount(pt.y)}</p>
                  </div>
                );
              }}
            />
            {groups.map((g, k) => <Scatter key={g} name={g} data={points.filter((p) => p.group === g)} fill={colorAt(k)} fillOpacity={0.8} isAnimationActive={false} />)}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#5C636B]">
        {groups.map((g, k) => (
          <span key={g} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorAt(k) }} />
            {g}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- curves on a number axis ---------------- */

export interface Curve {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: { x: number; y: number }[];
}

/** Lines over a number axis, such as days before an event. */
export function CurveChart({ curves, xFormat, unit, height = 260 }: { curves: Curve[]; xFormat: (x: number) => string; unit: string; height?: number }) {
  const xs = [...new Set(curves.flatMap((c) => c.points.map((p) => p.x)))].sort((a, b) => a - b);
  const data = xs.map((x) => Object.fromEntries([['x', x], ...curves.map((c) => [c.key, c.points.find((p) => p.x === x)?.y ?? null])]));
  return (
    <div>
      <div style={{ height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#EEF0F4" vertical={false} />
            <XAxis dataKey="x" type="number" domain={['dataMin', 'dataMax']} tick={{ fontSize: 11, fill: '#5C636B' }} tickFormatter={xFormat} tickLine={false} axisLine={{ stroke: '#D3D8E0' }} />
            <YAxis tick={{ fontSize: 11, fill: '#5C636B' }} width={44} tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtCount(v)} />
            <Tooltip labelFormatter={(x) => xFormat(Number(x))} formatter={(v, name) => [`${fmtCount(Number(v))} ${unit}`, curves.find((c) => c.key === name)?.label ?? String(name)]} labelStyle={{ fontWeight: 700, color: '#1B2A4E' }} />
            {curves.map((c) => <Line key={c.key} dataKey={c.key} stroke={c.color} strokeWidth={2.5} strokeDasharray={c.dashed ? '5 4' : undefined} dot={false} isAnimationActive={false} connectNulls />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#5C636B]">
        {curves.map((c) => (
          <span key={c.key} className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4" style={{ backgroundColor: c.color }} />
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- small multiples ---------------- */

/** One small line per item, all on the same scale so shapes compare fairly. Gaps stay gaps. */
export function SmallMultiples({ items, unit }: { items: { key: string; label: string; sub?: string; color: string; points: { date: string; value: number | null }[] }[]; unit: string }) {
  const max = Math.max(1, ...items.flatMap((i) => i.points.map((p) => p.value ?? 0)));
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((i) => (
        <div key={i.key} className="rounded-[14px] border border-[#EEF0F4] p-3">
          <p className="truncate text-[13px] font-bold text-[#1B2A4E]">{i.label}</p>
          {i.sub && <p className="truncate text-[11.5px] text-[#5C636B]">{i.sub}</p>}
          <div className="mt-1 h-[84px]" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={i.points} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <YAxis hide domain={[0, max]} />
                <XAxis dataKey="date" hide />
                <Tooltip labelFormatter={(d) => fmtDayShort(String(d))} formatter={(v) => [`${fmtCount(Number(v))} ${unit}`, i.label]} labelStyle={{ fontWeight: 700, color: '#1B2A4E' }} />
                <Line dataKey="value" stroke={i.color} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      ))}
    </div>
  );
}

const fmtDayShort = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/* ---------------- shaded share grid ---------------- */

/** Rows of shares (0 to 1), each cell shaded by its own value. Empty cells read "Too early". */
export function ShareGrid({ rows, columns, caption, color = '127,165,31', minWidth = 560 }: { rows: { label: string; lead?: string; cells: (number | null)[]; onOpen?: () => void }[]; columns: string[]; caption: string; color?: string; minWidth?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-[12.5px]" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="px-2 py-1 text-left font-bold text-[#5C636B]">{columns[0]}</th>
            {columns.slice(1).map((c) => <th key={c} scope="col" className="px-2 py-1 text-center font-bold text-[#5C636B]">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="whitespace-nowrap px-2 py-1.5 text-left font-semibold text-[#1B2A4E]">
                {r.onOpen ? <button type="button" onClick={r.onOpen} className="hover:underline">{r.label}</button> : r.label}
                {r.lead && <span className="ml-1.5 font-medium text-[#5C636B]">{r.lead}</span>}
              </th>
              {r.cells.map((v, k) => (
                <td key={k} className="rounded-[8px] px-2 py-1.5 text-center font-bold tabular-nums" style={{ backgroundColor: v === null ? '#F4F6FA' : `rgba(${color},${0.1 + v * 0.8})`, color: v === null ? '#8A919A' : v > 0.55 ? '#fff' : '#1B2A4E' }}>
                  {v === null ? 'Too early' : fmtPct(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Without a colour each bar gets its own from the palette; a colour is passed when it carries meaning. */
export function BarList({ items, color, colors, max }: { items: BarItem[]; color?: string; colors?: string[]; max?: number }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="py-6 text-center text-[13px] text-[#5C636B]">Nothing to show for this period.</p>;
  return (
    <ul className="space-y-3">
      {items.map((i, k) => {
        const c = colors?.[k] ?? color ?? colorAt(k);
        const inner = (
          <>
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[#363F48]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c }} aria-hidden="true" />
                {i.label}
              </span>
              <span className="shrink-0 font-bold tabular-nums text-[#1B2A4E]">{i.display ?? fmtCount(i.value)}</span>
            </div>
            <div className="mt-1 h-3.5 w-full rounded-full" style={{ backgroundColor: `${c}1F` }} aria-hidden="true">
              <div className="h-3.5 rounded-full" style={{ width: `${Math.max(i.value > 0 ? 1.5 : 0, (i.value / top) * 100)}%`, background: `linear-gradient(90deg, ${c}CC, ${c})` }} />
            </div>
            {i.sub && <p className="mt-0.5 text-[12px] text-[#5C636B]">{i.sub}</p>}
          </>
        );
        return (
          <li key={i.key}>
            {i.onOpen ? (
              <button type="button" onClick={i.onOpen} className="block w-full rounded-[10px] p-1 text-left hover:bg-[#F7F8FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]" aria-label={`${i.label}: ${i.display ?? fmtCount(i.value)}. See people`}>
                {inner}
              </button>
            ) : (
              <div className="p-1">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------- grid with shading ---------------- */

export function HeatGrid({ rows, columns, caption }: { rows: { label: string; cells: { value: number | null; title?: string; warn?: boolean }[] }[]; columns: string[]; caption: string }) {
  const max = Math.max(1, ...rows.flatMap((r) => r.cells.map((c) => c.value ?? 0)));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] border-separate border-spacing-1 text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="px-2 py-1 text-left font-bold text-[#5C636B]"><span className="sr-only">Row</span></th>
            {columns.map((c) => <th key={c} scope="col" className="px-2 py-1 text-left font-bold text-[#5C636B]">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="whitespace-nowrap px-2 py-1 text-left font-semibold text-[#363F48]">{r.label}</th>
              {r.cells.map((c, k) => (
                <td key={k} title={c.title} className="rounded-[8px] px-2 py-2 tabular-nums" style={{ backgroundColor: c.value === null ? '#F4F6FA' : `rgba(46,156,143,${0.1 + (c.value / max) * 0.75})`, color: c.value !== null && c.value / max > 0.5 ? '#fff' : '#1B2A4E' }}>
                  {c.value === null ? <span className="text-[#5C636B]">Not recorded</span> : fmtCount(c.value)}
                  {c.warn && <span className="ml-1 font-bold" title="Under 80% of services recorded">!</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- detail table: cards on phones ---------------- */

export interface Column<T> {
  key: string;
  label: string;
  value: (row: T) => Cell;
  render?: (row: T) => ReactNode;
  numeric?: boolean;
}

export function DetailTable<T>({ title, rows, columns, empty = 'Nothing to show for this period.', download, caption }: { title: string; rows: T[]; columns: Column<T>[]; empty?: string; download: string; caption: string }) {
  const [shown, setShown] = useState(20);
  const page = rows.slice(0, shown);
  const id = useId();
  return (
    <CardBoundary title={title}>
      <section aria-labelledby={`${id}-t`} className="min-w-0 rounded-2xl border border-[#D3D8E0] bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id={`${id}-t`} className="text-[16px] font-bold text-[#1B2A4E]">
            {title} <span className="text-[13px] font-semibold text-[#5C636B]">({fmtCount(rows.length)})</span>
          </h2>
          <button type="button" onClick={() => downloadCsv(download, columns.map((c) => c.label), rows.map((r) => columns.map((c) => c.value(r))))} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#D3D8E0] px-2.5 text-[12px] font-bold text-[#1B2A4E] hover:border-[#A6CE39] hover:bg-[#F7FBEC]" disabled={!rows.length}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download
          </button>
        </div>
        {!rows.length ? (
          <p className="text-[13.5px] text-[#5C636B]">{empty}</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[13px]">
                <caption className="sr-only">{caption}</caption>
                <thead>
                  <tr className="bg-[#E8EEFA]">
                    {columns.map((c, k) => <th key={c.key} scope="col" className={`px-3 py-2.5 font-bold text-[#1B2A4E] ${k === 0 ? 'rounded-l-[10px]' : ''} ${k === columns.length - 1 ? 'rounded-r-[10px]' : ''} ${c.numeric ? 'text-right' : ''}`}>{c.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {page.map((r, i) => (
                    <tr key={i} className="border-b border-[#EEF0F4] last:border-0 even:bg-[#FAFBFD] hover:bg-[#F7FBEC]">
                      {columns.map((c) => <td key={c.key} className={`px-3 py-2 ${c.numeric ? 'text-right tabular-nums' : ''}`}>{c.render ? c.render(r) : display(c.value(r))}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-3 md:hidden">
              {page.map((r, i) => (
                <li key={i} className="rounded-[12px] border border-[#E6E9EF] p-3" style={{ borderLeft: `4px solid ${colorAt(i)}` }}>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
                    {columns.map((c) => (
                      <div key={c.key} className="contents">
                        <dt className="text-[#5C636B]">{c.label}</dt>
                        <dd className="font-semibold text-[#1B2A4E]">{c.render ? c.render(r) : display(c.value(r))}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
            {rows.length > shown && (
              <button type="button" onClick={() => setShown((n) => n + 40)} className="mt-4 inline-flex h-9 items-center rounded-[10px] border border-[#D3D8E0] px-3 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]">
                Show more ({fmtCount(rows.length - shown)} left)
              </button>
            )}
          </>
        )}
      </section>
    </CardBoundary>
  );
}

const display = (v: Cell) => (v === null ? <span className="text-[#5C636B]">Not recorded</span> : typeof v === 'number' ? fmtCount(v) : v);

/* ---------------- the people behind a figure ---------------- */

export interface PeopleList {
  title: string;
  people: number[];
  kind: 'people' | 'visitors';
  /** Extra line per person, e.g. "Missed 3 Sundays". */
  detail?: (person: number) => string;
}

/** Opens the records behind a number, only for branches whose records this role may see. */
export function PeopleModal({ list, onClose, idx, viewer }: { list: PeopleList | null; onClose: () => void; idx: Index; viewer: Viewer }) {
  const rows = useMemo(() => {
    if (!list) return { open: [], hidden: 0 };
    const allowed = new Set(viewer.names[list.kind]);
    const people = list.people.map((i) => idx.ds.people[i]);
    const branchOf = (i: number) => idx.ds.people[i].branches[idx.ds.people[i].branches.length - 1].branchId;
    const open = people.filter((p) => allowed.has(branchOf(p.i)));
    return { open, hidden: people.length - open.length, branchOf };
  }, [list, idx, viewer]);
  return (
    <Modal open={!!list} onClose={onClose} title={list?.title ?? ''} description={list ? `${fmtCount(list.people.length)} people` : undefined} icon={<Users className="h-5 w-5" />} size="lg">
      {list && (
        <div className="space-y-3">
          {rows.hidden > 0 && <p className="rounded-[12px] bg-[#F4F6FA] px-3 py-2 text-[13px] text-[#363F48]">{fmtCount(rows.hidden)} people are in branches whose records are not open to your role. They are counted but not named.</p>}
          {rows.open.length > 0 ? (
            <ul className="divide-y divide-[#EEF0F4]">
              {rows.open.slice(0, 200).map((p) => (
                <li key={p.i} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-[13.5px]">
                  <span className="font-semibold text-[#1B2A4E]">
                    {p.recordId ? <Link to={`/people/${p.recordId}`} className="hover:underline">{p.name}</Link> : p.name}
                  </span>
                  <span className="text-[12.5px] text-[#5C636B]">
                    {scopeName(rows.branchOf!(p.i))}
                    {list.detail ? ` · ${list.detail(p.i)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            rows.hidden === 0 && <p className="text-[13.5px] text-[#5C636B]">No one to show.</p>
          )}
          {rows.open.length > 200 && <p className="text-[12.5px] text-[#5C636B]">Showing the first 200. Download the table on the page for the full list.</p>}
        </div>
      )}
    </Modal>
  );
}

/* ---------------- who needs attention ---------------- */

export interface AttentionItem {
  key: string;
  title: string;
  detail: string;
  count: number;
  /** Shown in place of the count when it is too small to show. */
  countLabel?: string;
  actions: { label: string; onClick?: () => void; to?: string }[];
}

export function AttentionList({ items, empty }: { items: AttentionItem[]; empty: string }) {
  return (
    <section aria-labelledby="attn" className="rounded-2xl border border-[#D3D8E0] bg-white p-6">
      <h2 id="attn" className="flex items-center gap-2 text-[16px] font-bold text-[#1B2A4E]">
        <span className="h-5 w-1.5 rounded-full bg-[#F0A23B]" aria-hidden="true" />
        Who needs attention
      </h2>
      {!items.length ? (
        <p className="mt-2 text-[13.5px] text-[#5C636B]">{empty}</p>
      ) : (
        <ul className="mt-4 divide-y divide-[#EEF0F4]">
          {items.map((i, k) => (
            <li key={i.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold tabular-nums" style={{ backgroundColor: k % 2 ? '#E8EEFA' : '#FFF3E0', color: k % 2 ? BRAND.blue : '#7A4A0C' }} aria-hidden="true">
                  <UserRound className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                <p className="text-[14px] font-bold text-[#1B2A4E]">
                  <span className="tabular-nums">{i.countLabel ?? fmtCount(i.count)}</span> {i.title}
                </p>
                <p className="text-[12.5px] text-[#5C636B]">{i.detail}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {i.actions.map((a) =>
                  a.to ? (
                    <Link key={a.label} to={a.to} className="inline-flex h-9 items-center rounded-[10px] border border-[#2B4373]/30 bg-[#E8EEFA] px-3 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#DCE5F7]">{a.label}</Link>
                  ) : (
                    <button key={a.label} type="button" onClick={a.onClick} disabled={!i.count} className="inline-flex h-9 items-center rounded-[10px] bg-[#A6CE39] px-3 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-50">{a.label}</button>
                  ),
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------- forecast ---------------- */

export interface ForecastChartProps {
  recent: { date: string; value: number | null }[];
  points: { date: string; low: number; mid: number; high: number }[];
  unit: string;
  format: (n: number) => string;
  height?: number;
}

/** Recent weeks as a line, then the forecast as a shaded range with its middle dashed. */
export function ForecastChart({ recent, points, unit, format, height = 280 }: ForecastChartProps) {
  const data = useMemo(() => {
    const rows: Record<string, number | null | [number, number]>[] = recent.map((r) => ({ x: dayNumber(r.date), actual: r.value }));
    // The forecast starts from the last actual week so the two lines join.
    const lastActual = [...recent].reverse().find((r) => r.value !== null);
    if (lastActual) {
      const row = rows.find((r) => r.x === dayNumber(lastActual.date))!;
      row.mid = lastActual.value;
      row.range = [lastActual.value!, lastActual.value!];
    }
    for (const p of points) rows.push({ x: dayNumber(p.date), mid: p.mid, range: [p.low, p.high] });
    return rows;
  }, [recent, points]);
  const max = Math.max(0, ...points.map((p) => p.high), ...recent.map((r) => r.value ?? 0));
  const axisWidth = Math.max(40, format(max).length * 7.5 + 14);
  return (
    <div style={{ height }} data-forecast-chart>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#EEF0F4" vertical={false} />
          <XAxis dataKey="x" type="number" domain={['dataMin', 'dataMax']} tickFormatter={(x: number) => fmtShortDay(fromDayNumber(x))} tick={{ fontSize: 11, fill: '#5C636B' }} tickLine={false} axisLine={{ stroke: '#D3D8E0' }} />
          <YAxis width={axisWidth} tickFormatter={(v: number) => format(v)} tick={{ fontSize: 11, fill: '#5C636B' }} tickLine={false} axisLine={false} />
          <Tooltip
            labelFormatter={(x) => fmtDay(fromDayNumber(Number(x)))}
            formatter={(v, name) => (Array.isArray(v) ? [`${format(Number(v[0]))} to ${format(Number(v[1]))}`, 'Likely range'] : [format(Number(v)), name === 'actual' ? `Actual (${unit})` : 'Forecast, middle'])}
          />
          {points[0] && <ReferenceLine x={dayNumber(points[0].date) - 7} stroke="#8A919A" strokeDasharray="3 3" label={{ value: 'Today', position: 'insideTopRight', fontSize: 11, fill: '#5C636B' }} />}
          <Area dataKey="range" stroke="none" fill={BRAND.lime} fillOpacity={0.28} isAnimationActive={false} connectNulls />
          <Line dataKey="actual" stroke={BRAND.blue} strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line dataKey="mid" stroke={BRAND.green} strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 3, fill: BRAND.green }} isAnimationActive={false} connectNulls />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
