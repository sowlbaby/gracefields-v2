import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Lightbulb, LifeBuoy, Minus } from 'lucide-react';
import { scopeName } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import { controlBase } from '../../components/settings/settingsUi';
import { computeMetric, Ctx } from '../../analytics/service';
import * as X from '../../analytics/explore';
import * as Z from '../../analytics/explore5';
import { fmtCount, fmtPct } from '../../analytics/rules';
import { addDays, fmtDay } from '../../analytics/time';
import { AttentionList, ChartCard, KeyMessage, KpiRow, SmallMultiples, TimeChart } from '../../components/analytics/AnalyticsCharts';
import { BRAND, colorAt } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { usePageCtx, usePeople } from './pageKit';

const GROUPS: Z.SizeGroup[] = ['Large', 'Medium', 'Small'];
const measure = (key: string) => Z.BRANCH_MEASURES.find((m) => m.key === key)!;

function useBranches(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    const rows = Z.branchRows(ctx, branches, (k, b) => computeMetric(k, ctx, { branch: b }));
    // 26 weeks of Sundays per branch, ending with the period, on one scale.
    const from = addDays(period.to, -181);
    const series = branches.map((b) => ({ b, points: X.attendanceSeries(ctx, [b], from, period.to, 'sunday').map((p) => ({ date: p.date, value: p.value })) }));
    return { ...pc, rows, series };
  }, [ctx, pc, period, branches]);
}

type BData = ReturnType<typeof useBranches>;

const needsSupport = (d: BData) => d.rows.filter(Z.needsSupport);
const ideasToShare = (d: BData) => d.rows.filter((r) => r.strengths.length);

function Trend({ v }: { v: Z.BranchRow['values'][string] }) {
  if (v.change === null) return <span className="text-[#8A919A]">·</span>;
  // The arrow shows a real move against the branch's own past; the colour says whether it is good.
  const moved = v.fell || v.better === true;
  const Icon = !moved ? Minus : v.change > 0 ? ArrowUpRight : ArrowDownRight;
  const pts = Math.round(Math.abs(v.change) * 100);
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11.5px] font-bold ${v.better === true ? 'text-[#2F7D4F]' : v.fell ? 'text-[#A23B2C]' : 'text-[#5C636B]'}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {pts === 0 ? 'steady' : `${v.change > 0 ? '+' : '−'}${pts}${v.rate ? ' pts' : '%'}`}
    </span>
  );
}

function ComparisonTable({ d, onOpen }: { d: BData; onOpen: (b: BranchId) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] border-separate border-spacing-0 text-[12.5px]">
        <caption className="sr-only">Branches compared with their own past, grouped by size</caption>
        <thead>
          <tr className="bg-[#E8EEFA]">
            <th scope="col" className="rounded-l-[10px] px-3 py-2 text-left font-bold text-[#1B2A4E]">Branch</th>
            <th scope="col" className="px-3 py-2 text-right font-bold text-[#1B2A4E]">Members</th>
            {Z.BRANCH_MEASURES.map((m, k) => <th key={m.key} scope="col" className={`px-3 py-2 text-left font-bold text-[#1B2A4E] ${k === Z.BRANCH_MEASURES.length - 1 ? 'rounded-r-[10px]' : ''}`}>{m.label}</th>)}
          </tr>
        </thead>
        {GROUPS.map((g) => {
          const rows = d.rows.filter((r) => r.group === g);
          if (!rows.length) return null;
          return (
            <tbody key={g}>
              <tr>
                <th colSpan={2 + Z.BRANCH_MEASURES.length} scope="colgroup" className="px-3 pb-1 pt-4 text-left text-[11.5px] font-bold uppercase tracking-wide text-[#2B4373]">
                  {g} branches <span className="font-semibold normal-case tracking-normal text-[#5C636B]">· {Z.SIZE_HINT[g]}</span>
                </th>
              </tr>
              {rows.map((r) => (
                <tr key={r.branchId} className="border-b border-[#EEF0F4]">
                  <th scope="row" className="border-b border-[#EEF0F4] px-3 py-2 text-left">
                    <button type="button" onClick={() => onOpen(r.branchId)} className="font-bold text-[#1B2A4E] hover:underline">{scopeName(r.branchId)}</button>
                  </th>
                  <td className="border-b border-[#EEF0F4] px-3 py-2 text-right tabular-nums">{fmtCount(r.members)}</td>
                  {Z.BRANCH_MEASURES.map((m) => {
                    const v = r.values[m.key];
                    return (
                      <td key={m.key} className={`border-b border-[#EEF0F4] px-3 py-2 ${r.concerns.includes(m.key) ? 'bg-[#FFF6F4]' : r.strengths.includes(m.key) ? 'bg-[#F3FAF0]' : ''}`}>
                        <span className="block font-semibold tabular-nums text-[#1B2A4E]">{v.display.replace(/ \(.*\)/, '')}</span>
                        <Trend v={v} />
                        {v.belowTarget && <span className="ml-1 text-[11px] font-semibold text-[#A23B2C]">below target</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

function SupportCards({ d, onOpen }: { d: BData; onOpen: (b: BranchId) => void }) {
  const support = needsSupport(d);
  const ideas = ideasToShare(d);
  const card = (title: string, Icon: typeof Lightbulb, color: string, tint: string, list: Z.BranchRow[], keys: (r: Z.BranchRow) => string[], text: (k: string) => string, empty: string) => (
    <section className="rounded-2xl border border-[#D3D8E0] bg-white p-6" aria-label={title}>
      <h2 className="mb-4 flex items-center gap-2 text-[16px] font-bold text-[#1B2A4E]">
        <span className="flex h-8 w-8 items-center justify-center rounded-[10px]" style={{ backgroundColor: tint, color }}><Icon className="h-4 w-4" aria-hidden="true" /></span>
        {title} <span className="text-[13px] font-semibold text-[#5C636B]">({list.length})</span>
      </h2>
      {list.length ? (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={r.branchId} className="rounded-[12px] border-l-4 bg-[#F7F8FB] px-4 py-3" style={{ borderColor: color }}>
              <button type="button" onClick={() => onOpen(r.branchId)} className="text-[14px] font-bold text-[#1B2A4E] hover:underline">{scopeName(r.branchId)}</button>
              <ul className="mt-1 space-y-0.5 text-[12.5px] text-[#363F48]">
                {keys(r).map((k) => <li key={k}><span className="font-semibold">{measure(k).label}:</span> {text(k)}</li>)}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-[#5C636B]">{empty}</p>
      )}
    </section>
  );
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {card('Needs support', LifeBuoy, BRAND.coral, '#FDECEA', support, (r) => r.concerns, (k) => measure(k).support, 'No branch needs extra support on these measures right now.')}
      {card('Ideas to share', Lightbulb, '#3BA776', '#E6F4EA', ideas, (r) => r.strengths, (k) => measure(k).idea, 'No branch improved clearly on these measures this period.')}
    </div>
  );
}

/* ---------------- pages ---------------- */

export function BranchesComparison({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useBranches(ctx);
  const { open, modal } = usePeople(ctx);
  const navigate = useNavigate();
  const goTo = (b: BranchId) => {
    const q = new URLSearchParams(search.replace(/^\?/, ''));
    q.set('b', b);
    navigate(`/analytics/branches/branch?${q}`);
  };
  const support = needsSupport(d);
  const ideas = ideasToShare(d);
  const gaps = Z.churchWideGaps(d.rows);
  return (
    <>
      <KpiRow search={search} results={['branches.comparison', 'attendance.avgSunday', 'attendance.servicesRecorded', 'visitors.contacted72h'].map((k) => d.metric(k))} />
      <KeyMessage>
        {fmtCount(d.rows.length)} branches, each compared with its own past. {support.length ? `${support.length} need${support.length === 1 ? 's' : ''} support (${support.map((r) => scopeName(r.branchId)).join(', ')})` : 'None needs extra support'}
        {ideas.length ? ` and ${ideas.length} ${ideas.length === 1 ? 'has' : 'have'} ideas to share.` : '.'}
        {gaps.length ? ` ${gaps.map((k) => measure(k).label).join(' and ')} ${gaps.length === 1 ? 'is' : 'are'} below target in most branches: a church-wide matter.` : ''}
      </KeyMessage>
      <ChartCard
        accent={colorAt(0)}
        title="Branches against their own past"
        unit="Latest value, and change against the previous period (points for rates, percent for counts)"
        period={d.period.label}
        metricKey="branches.comparison"
        tab="branches"
        search={search}
        summary="Each branch's measures, with the change against its own previous period."
        table={{ headers: ['Branch', 'Size', 'Members', ...Z.BRANCH_MEASURES.map((m) => m.label)], rows: d.rows.map((r) => [scopeName(r.branchId), r.group, r.members, ...Z.BRANCH_MEASURES.map((m) => r.values[m.key].display)]) }}
        note={`Branches are grouped by size and listed in the usual order, never ranked. A change counts when it is at least ${(ctx.settings.targets['insights.changePct'] ?? 10)}% (5 points for rates); a rate below its target is marked too.`}
      >
        <ComparisonTable d={d} onOpen={goTo} />
      </ChartCard>
      <ChartCard
        accent={colorAt(1)}
        title="Sunday attendance in each branch, on the same scale"
        unit="People each Sunday"
        period="Last 26 weeks"
        metricKey="attendance.avgSunday"
        tab="branches"
        search={search}
        summary="Small lines of Sunday attendance for each branch, all on one scale."
        table={{ headers: ['Branch', 'First Sunday', 'Last Sunday'], rows: d.series.map((s) => [scopeName(s.b), s.points.find((p) => p.value !== null)?.value ?? '', [...s.points].reverse().find((p) => p.value !== null)?.value ?? '']) }}
        note="Gaps are Sundays without attendance recorded, never zero."
      >
        <SmallMultiples unit="people" items={d.series.map((s, k) => ({ key: s.b, label: scopeName(s.b), sub: `${d.rows.find((r) => r.branchId === s.b)?.group} · ${fmtCount(d.rows.find((r) => r.branchId === s.b)?.members ?? 0)} members`, color: colorAt(k), points: s.points }))} />
      </ChartCard>
      <SupportCards d={d} onOpen={goTo} />
      <InsightPanel ctx={ctx} page="branches" onPeople={open} />
      {modal}
    </>
  );
}

export function BranchesBranch({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useBranches(ctx);
  const { open, modal } = usePeople(ctx);
  const fromUrl = new URLSearchParams(useLocation().search).get('b') as BranchId | null;
  const [picked, setPicked] = useState<BranchId>(fromUrl && d.branches.includes(fromUrl) ? fromUrl : d.branches[0]);
  const row = d.rows.find((r) => r.branchId === picked);
  const series = d.series.find((s) => s.b === picked);
  if (!row || !series) return <KeyMessage>No branch to show.</KeyMessage>;
  const name = scopeName(row.branchId);
  const steady = Z.BRANCH_MEASURES.filter((m) => !row.strengths.includes(m.key) && !row.concerns.includes(m.key));
  return (
    <>
      <KpiRow search={search} results={['attendance.avgSunday', 'people.active', 'visitors.contacted72h', 'attendance.servicesRecorded'].map((k) => computeMetric(k, ctx, { branch: row.branchId }))} />
      <KeyMessage>
        {name}, a {row.group.toLowerCase()} branch with {fmtCount(row.members)} members: {row.strengths.length ? `doing better on ${row.strengths.map((k) => measure(k).label.toLowerCase()).join(' and ')}` : 'no clear gains'}
        {row.concerns.length ? `; needs support with ${row.concerns.map((k) => measure(k).label.toLowerCase()).join(' and ')}.` : '; no concerns.'}
      </KeyMessage>
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#D3D8E0] bg-white p-4">
        <label htmlFor="br-pick" className="block">
          <span className="block text-[11.5px] font-bold uppercase tracking-wide text-[#2B4373]">Branch</span>
          <select id="br-pick" value={picked} onChange={(e) => setPicked(e.target.value as BranchId)} className={`${controlBase} mt-1 min-w-[220px]`}>
            {d.branches.map((b) => <option key={b} value={b}>{scopeName(b)}</option>)}
          </select>
        </label>
        <p className="pb-2 text-[12.5px] text-[#5C636B]">{row.group} · {Z.SIZE_HINT[row.group]} · compared with its own previous period</p>
      </div>
      <ChartCard
        accent={colorAt(0)}
        title={`Sunday attendance at ${name}`}
        unit="People each Sunday"
        period={`26 weeks to ${fmtDay(d.period.to)}`}
        metricKey="attendance.avgSunday"
        tab="branches"
        search={search}
        summary={`Sunday attendance at ${name} over 26 weeks.`}
        table={{ headers: ['Sunday', 'People'], rows: series.points.map((p) => [fmtDay(p.date), p.value ?? 'Not recorded']) }}
        note="Gaps are Sundays without attendance recorded."
      >
        <TimeChart unit="People" series={[{ key: 'att', label: name, color: BRAND.sky, points: series.points.map((p) => ({ ...p, missing: [] })) }]} />
      </ChartCard>
      <div className="grid gap-6 xl:grid-cols-3">
        {[
          { title: 'Strengths', color: '#3BA776', tint: '#E6F4EA', keys: row.strengths, text: (k: string) => `${row.values[k].display.replace(/ \(.*\)/, '')}, better than before. ${measure(k).idea}`, empty: 'No clear gains this period.' },
          { title: 'Concerns', color: BRAND.coral, tint: '#FDECEA', keys: row.concerns, text: (k: string) => `${row.values[k].display.replace(/ \(.*\)/, '')}${row.values[k].belowTarget ? ', below target' : ', lower than before'}.`, empty: 'No concerns this period.' },
          { title: 'Suggested support', color: BRAND.blue, tint: '#E8EEFA', keys: row.concerns, text: (k: string) => measure(k).support, empty: 'Keep doing what works; consider sharing it with other branches.' },
        ].map((c) => (
          <section key={c.title} aria-label={c.title} className="rounded-2xl border border-[#D3D8E0] bg-white p-6">
            <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold text-[#1B2A4E]"><span className="h-5 w-1.5 rounded-full" style={{ backgroundColor: c.color }} />{c.title}</h2>
            {c.keys.length ? (
              <ul className="space-y-2">
                {c.keys.map((k) => <li key={k} className="rounded-[10px] px-3 py-2 text-[13px] text-[#363F48]" style={{ backgroundColor: c.tint }}><span className="font-bold text-[#1B2A4E]">{measure(k).label}:</span> {c.text(k)}</li>)}
              </ul>
            ) : (
              <p className="text-[13px] text-[#5C636B]">{c.empty}</p>
            )}
          </section>
        ))}
      </div>
      <InsightPanel ctx={ctx} page="branches" onPeople={open} />
      <AttentionList
        items={row.concerns.map((k) => ({ key: k, title: measure(k).label.toLowerCase(), detail: measure(k).support, count: 1, actions: [] }))}
        empty={`${name} needs no extra support on these measures right now.`}
      />
      <section aria-label="Steady measures" className="rounded-2xl border border-[#D3D8E0] bg-white p-6">
        <h2 className="mb-3 text-[16px] font-bold text-[#1B2A4E]">All measures for {name}</h2>
        <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
          {Z.BRANCH_MEASURES.map((m) => (
            <div key={m.key} className="flex items-center justify-between gap-3 border-b border-[#EEF0F4] py-1.5">
              <dt className="text-[#363F48]">{m.label}</dt>
              <dd className="flex items-center gap-2 font-semibold tabular-nums text-[#1B2A4E]">{row.values[m.key].display.replace(/ \(.*\)/, '')} <Trend v={row.values[m.key]} /></dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[12px] text-[#5C636B]">{steady.length} of {Z.BRANCH_MEASURES.length} measures are steady against {name}'s own past. {fmtPct(row.values['attendance.servicesRecorded']?.value ?? 0)} of services were recorded, so figures are {row.values['attendance.servicesRecorded']?.value !== null && (row.values['attendance.servicesRecorded'].value ?? 0) < 0.9 ? 'less complete than usual' : 'well covered'}.</p>
      </section>
      {modal}
    </>
  );
}
