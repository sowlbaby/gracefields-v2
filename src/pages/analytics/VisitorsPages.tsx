import { useMemo } from 'react';
import { BranchId } from '../../settings/types';
import { scopeName } from '../../settings/branches';
import { Ctx } from '../../analytics/service';
import * as X from '../../analytics/explore';
import { fmtCount, fmtPct } from '../../analytics/rules';
import { addDays, fmtDay, fmtMonth } from '../../analytics/time';
import { AVisitor } from '../../analytics/types';
import { followUpOutcome } from '../../analytics/generate';
import { AttentionItem, AttentionList, BarList, ChartCard, DetailTable, KeyMessage, KpiRow, TimeChart } from '../../components/analytics/AnalyticsCharts';
import { colorAt, BRAND } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { changePhrase, findingTitle, messageFor, usePageCtx, usePeople } from './pageKit';

/** Blue to green along the pathway. */
const FUNNEL_COLORS = ['#1B2A4E', '#2B4373', '#33719F', '#2E86A8', '#2E9C8F', '#4FA65E', '#7FA51F', '#A6CE39'];

function useVisitors(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    const list = X.visitorsIn(ctx, period, branches).sort((a, b) => b.firstVisit.localeCompare(a.firstVisit));
    // Weekly line over at least 12 weeks, so a short period still shows the trend around it.
    const from = period.weeks && period.weeks >= 12 ? period.from : addDays(period.to, -83);
    const firstSunday = addDays(from, (7 - new Date(`${from}T12:00:00Z`).getUTCDay()) % 7);
    const series = X.visitorSeries(ctx, branches, firstSunday, period.to);
    const sources = X.sourceParts(ctx, period, branches);
    const speed = X.contactSpeedParts(ctx, period, branches);
    const funnel = X.funnelParts(list);
    const stalled = X.stalledPeople(ctx, branches);
    const notContacted = X.notContacted(ctx, branches);
    return { ...pc, list, series, sources, speed, funnel, stalled, notContacted };
  }, [ctx, pc, period, branches]);
}

type VData = ReturnType<typeof useVisitors>;
type Open = ReturnType<typeof usePeople>['open'];

const hours = (v: AVisitor) => {
  const h = X.hoursToContact(v);
  return h === null ? null : Math.round(h);
};

function visitorAttention(d: VData, open: Open): AttentionItem[] {
  const byStage = new Map<string, X.Stalled[]>();
  for (const s of d.stalled) (byStage.get(s.stage) ?? byStage.set(s.stage, []).get(s.stage)!).push(s);
  const worst = [...byStage].sort((a, b) => b[1].length - a[1].length)[0];
  const label = (stage: string) => X.PATH_STAGES.find((s) => s.id === stage)!.label;
  const items: AttentionItem[] = [
    {
      key: 'not-contacted',
      title: 'visitors not contacted after 72 hours',
      detail: 'First visit in the last 4 weeks and no contact recorded yet.',
      count: d.notContacted.length,
      actions: [
        { label: 'See people', onClick: () => open({ title: 'Not contacted after 72 hours', people: d.notContacted.map((v) => v.person), kind: 'visitors', detail: (i) => { const v = d.notContacted.find((x) => x.person === i)!; return `First visit ${fmtDay(v.firstVisit)}${v.owner ? `, owner ${v.owner}` : ', no owner'}`; } }) },
        { label: 'Open follow up tasks', to: '/visitors/tasks' },
      ],
    },
  ];
  if (worst) {
    items.push({
      key: 'stalled',
      title: `people stalled at ${label(worst[0])}`,
      detail: `Longer than the limit in Settings (${worst[1][0].limit} days). ${fmtCount(d.stalled.length)} stalled across all stages.`,
      count: worst[1].length,
      actions: [
        { label: 'See people', onClick: () => open({ title: `Stalled at ${label(worst[0])}`, people: worst[1].map((s) => s.person), kind: 'visitors', detail: (i) => { const s = worst[1].find((x) => x.person === i)!; return `${s.days} days${s.owner ? `, owner ${s.owner}` : ''}`; } }) },
        { label: 'Open pathway', to: '/assimilation' },
      ],
    });
  }
  return items;
}

function TrendCard({ d, search }: { d: VData; search: string }) {
  const ft = d.metric('visitors.firstTime');
  return (
    <ChartCard
      accent={colorAt(3)}
      title={findingTitle('First time visitors', ft, 'First time visitors each week')}
      unit="Visitors per Sunday"
      period={`${fmtDay(d.series[0]?.date ?? d.period.from)} to ${fmtDay(d.period.to)}`}
      metricKey="visitors.firstTime"
      tab="visitors"
      search={search}
      summary={`First time visitors per Sunday, ${d.series.length} weeks.`}
      table={{ headers: ['Sunday', 'First time visitors'], rows: d.series.map((p) => [fmtDay(p.date), p.value]) }}
    >
      <TimeChart unit="visitors" series={[{ key: 'ft', label: 'First time visitors', color: '#2B4373', points: d.series }]} />
    </ChartCard>
  );
}

function SourceCard({ d, search, open }: { d: VData; search: string; open: Open }) {
  const best = d.sources.filter((s) => s.rate?.state === 'ok').sort((a, b) => (b.rate!.value ?? 0) - (a.rate!.value ?? 0))[0];
  return (
    <ChartCard
      accent={colorAt(4)}
      title={best ? `${best.label} visitors came back most often` : 'Visitors by source'}
      unit="First time visitors, with the share who came back within 6 weeks"
      period={d.period.label}
      metricKey="visitors.bySource"
      tab="visitors"
      search={search}
      summary={d.sources.map((s) => `${s.label}: ${s.value}, came back ${s.rate?.display}`).join('; ')}
      table={{ headers: ['Source', 'Visitors', 'Came back within 6 weeks'], rows: d.sources.map((s) => [s.label, s.value, s.rate?.display ?? '']) }}
      note="Return rates only count visitors whose 6 weeks have passed. Under 20 visitors, only counts are shown."
    >
      <BarList items={d.sources.map((s) => ({ key: s.key, label: s.label, value: s.value, sub: `Came back: ${s.rate?.state === 'no-data' ? 'too early to judge' : s.rate?.display}`, onOpen: () => open({ title: `Visitors from ${s.label}`, people: s.people ?? [], kind: 'visitors' }) }))} />
    </ChartCard>
  );
}

function SpeedCard({ d, search, open }: { d: VData; search: string; open: Open }) {
  const items = d.speed.filter((s) => s.rate && s.rate.state === 'ok');
  return (
    <ChartCard
      accent={colorAt(5)}
      title="Faster contact is linked with more visitors coming back"
      unit="Share who came back within 6 weeks, by time to first contact"
      period={d.period.label}
      metricKey="visitors.contacted72h"
      tab="visitors"
      search={search}
      summary={d.speed.map((s) => `${s.label}: ${s.rate?.display}`).join('; ')}
      table={{ headers: ['First contact', 'Visitors', 'Came back within 6 weeks'], rows: d.speed.map((s) => [s.label, s.value, s.rate?.display ?? '']) }}
      note={<strong className="font-bold text-[#6B4410]">Linked, not proven cause: visitors who were keener may also have been easier to reach.</strong>}
    >
      {items.length ? (
        <BarList max={1} colors={[BRAND.green, BRAND.teal, BRAND.amber, BRAND.coral]} items={d.speed.map((s) => ({ key: s.key, label: `${s.label} (${fmtCount(s.value)})`, value: s.rate?.value ?? 0, display: s.rate?.display ?? '', onOpen: () => open({ title: `First contact ${s.label.toLowerCase()}`, people: s.people ?? [], kind: 'visitors' }) }))} />
      ) : (
        <p className="text-[13px] text-[#5C636B]">Too early to judge: these visitors have not had 6 full weeks yet. Choose a longer period.</p>
      )}
    </ChartCard>
  );
}

function FunnelCard({ parts, title, period, search, open, early }: { parts: X.Part[]; title: string; period: string; search: string; open: Open; early?: boolean }) {
  const first = parts[0]?.value ?? 0;
  return (
    <ChartCard
      accent={colorAt(6)}
      title={title}
      unit="The same visitors, followed through each stage"
      period={period}
      metricKey="visitors.funnel"
      tab="visitors"
      search={search}
      summary={parts.map((p) => `${p.label}: ${p.value}`).join('; ')}
      table={{ headers: ['Stage', 'People', 'Share of first time visitors'], rows: parts.map((p) => [p.label, p.value, first ? fmtPct(p.value / first) : '']) }}
      note={early ? 'Too early to judge the later stages: these visitors came in the last 3 months and are still moving through the pathway.' : undefined}
    >
      <BarList colors={FUNNEL_COLORS} items={parts.map((p, k) => ({ key: p.key, label: p.label, value: p.value, display: `${fmtCount(p.value)}${first && k ? ` (${fmtPct(p.value / first)})` : ''}`, sub: k && parts[k - 1].value ? `${fmtPct(p.value / parts[k - 1].value)} of the stage before` : undefined, onOpen: () => open({ title: `Reached ${p.label}`, people: p.people ?? [], kind: 'visitors' }) }))} />
    </ChartCard>
  );
}

function VisitorTable({ ctx, d }: { ctx: Ctx; d: VData }) {
  const allowed = new Set<BranchId>(ctx.viewer.names.visitors);
  const rows = d.list.filter((v) => allowed.has(v.branchId));
  return (
    <DetailTable
      title="First time visitors"
      download={`visitors ${d.period.label}`}
      caption="First time visitors in the period"
      rows={rows}
      empty={d.list.length ? 'These visitors are in branches whose records are not open to your role.' : 'No first time visitors in this period.'}
      columns={[
        { key: 'name', label: 'Name', value: (v) => ctx.idx.ds.people[v.person].name },
        { key: 'branch', label: 'Branch', value: (v) => scopeName(v.branchId) },
        { key: 'first', label: 'First visit', value: (v) => fmtDay(v.firstVisit) },
        { key: 'source', label: 'Source', value: (v) => v.source },
        { key: 'contact', label: 'Contacted after (hours)', numeric: true, value: (v) => hours(v) },
        { key: 'outcome', label: 'Outcome', value: (v) => followUpOutcome(v) },
        { key: 'owner', label: 'Owner', value: (v) => v.owner ?? 'No owner' },
      ]}
    />
  );
}

/* ---------------- pages ---------------- */

export function VisitorsOverview({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useVisitors(ctx);
  const { open, modal } = usePeople(ctx);
  const ft = d.metric('visitors.firstTime');
  const c72 = d.metric('visitors.contacted72h');
  return (
    <>
      <KeyMessage>{messageFor(ft, `${ft.display.replace(' visitors', '')} first time visitors came${changePhrase(ft)}${c72.state === 'ok' ? `; ${c72.display} were contacted within 72 hours.` : '.'}`)}</KeyMessage>
      <KpiRow search={search} results={['visitors.firstTime', 'visitors.contacted72h', 'visitors.secondVisit', 'visitors.timeToContact'].map((k) => d.metric(k))} />
      <TrendCard d={d} search={search} />
      <div className="grid gap-6 xl:grid-cols-2">
        <SourceCard d={d} search={search} open={open} />
        <SpeedCard d={d} search={search} open={open} />
        <FunnelCard parts={d.funnel} title="How far this period's visitors have come" period={d.period.label} search={search} open={open} early={addDays(d.period.to, 90) > ctx.idx.ds.today} />
      </div>
      <InsightPanel ctx={ctx} page="visitors" onPeople={open} />
      <AttentionList items={visitorAttention(d, open)} empty="No visitors need attention right now." />
      <VisitorTable ctx={ctx} d={d} />
      {modal}
    </>
  );
}

export function VisitorsFunnel({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useVisitors(ctx);
  const { open, modal } = usePeople(ctx);
  const months = useMemo(() => X.cohorts(ctx, d.branches, 12), [ctx, d.branches]);
  const fun = d.metric('visitors.funnel');
  const judged = months.filter((m) => !m.early && m.visitors.length);
  const regularShare = (m: (typeof months)[number]) => (m.visitors.length ? m.parts[1].value / m.visitors.length : 0);
  return (
    <>
      <KeyMessage>{fun.state === 'ok' || fun.state === 'too-few' ? `${fun.display} of this period's first time visitors became regular visitors.${fun.note ? ` ${fun.note}` : ''}` : `Pathway: ${fun.display}.`}</KeyMessage>
      <KpiRow search={search} results={['visitors.funnel', 'visitors.secondVisit', 'visitors.thirdVisit', 'visitors.stageDays'].map((k) => d.metric(k))} />
      <FunnelCard parts={d.funnel} title="How far this period's visitors have come" period={d.period.label} search={search} open={open} early={addDays(d.period.to, 90) > ctx.idx.ds.today} />
      <ChartCard
        accent={colorAt(7)}
        title={judged.length ? `Of visitors from ${fmtMonth(judged[judged.length - 1].month)}, ${fmtPct(regularShare(judged[judged.length - 1]))} became regular visitors` : 'Visitors by month, followed through the stages'}
        unit="Share of each month's first time visitors reaching each stage"
        period="Last 12 months"
        metricKey="visitors.funnel"
        tab="visitors"
        search={search}
        summary="Each row follows the visitors from one month through the pathway stages."
        table={{ headers: ['Visitor month', 'Visitors', ...X.PATH_STAGES.slice(1).map((s) => s.label)], rows: months.map((m) => [fmtMonth(m.month), m.visitors.length, ...m.parts.slice(1).map((p) => (m.visitors.length ? fmtPct(p.value / m.visitors.length) : ''))]) }}
        note="Months from the last 3 months are marked: their visitors are still moving through the stages."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-separate border-spacing-1 text-[12.5px]">
            <caption className="sr-only">Visitors by month followed through the pathway</caption>
            <thead>
              <tr>
                <th scope="col" className="px-2 py-1 text-left font-bold text-[#5C636B]">Month</th>
                <th scope="col" className="px-2 py-1 text-right font-bold text-[#5C636B]">Visitors</th>
                {X.PATH_STAGES.slice(1).map((s) => <th key={s.id} scope="col" className="px-2 py-1 text-left font-bold text-[#5C636B]">{s.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row" className="whitespace-nowrap px-2 py-1 text-left font-semibold text-[#363F48]">
                    {fmtMonth(m.month)}
                    {m.early && <span className="ml-1 rounded-full bg-[#ECEEF2] px-1.5 text-[10.5px] font-bold text-[#5C636B]">Too early</span>}
                  </th>
                  <td className="px-2 py-1 text-right tabular-nums">{fmtCount(m.visitors.length)}</td>
                  {m.parts.slice(1).map((p) => {
                    const share = m.visitors.length ? p.value / m.visitors.length : 0;
                    return (
                      <td key={p.key} className="rounded-[6px] px-2 py-1.5 tabular-nums" style={{ backgroundColor: `rgba(127,165,31,${Math.min(1, 0.08 + share * 1.6)})`, color: share > 0.35 ? '#fff' : '#1B2A4E' }} title={`${fmtCount(p.value)} of ${fmtCount(m.visitors.length)}`}>
                        {m.visitors.length < 20 ? `${p.value} of ${m.visitors.length}` : fmtPct(share)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
      <InsightPanel ctx={ctx} page="visitors" onPeople={open} />
      <AttentionList items={visitorAttention(d, open).slice(1)} empty="No one is stalled in the pathway." />
      {modal}
    </>
  );
}

export function VisitorsFollowUp({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useVisitors(ctx);
  const { open, modal } = usePeople(ctx);
  const outcomes = useMemo(() => X.outcomeParts(ctx, d.period, d.branches), [ctx, d.period, d.branches]);
  const owners = useMemo(() => {
    const by = new Map<string, AVisitor[]>();
    for (const v of d.list) (by.get(v.owner ?? 'No owner') ?? by.set(v.owner ?? 'No owner', []).get(v.owner ?? 'No owner')!).push(v);
    const due = (v: AVisitor) => Date.parse(`${v.firstVisit}T12:00:00Z`) + 72 * 3600000 <= Date.parse(`${ctx.idx.ds.today}T12:00:00Z`);
    return [...by].map(([owner, list]) => {
      const judged = list.filter(due);
      const inTime = judged.filter((v) => (X.hoursToContact(v) ?? Infinity) <= 72).length;
      return { owner, visitors: list.length, judged: judged.length, inTime };
    }).sort((a, b) => b.visitors - a.visitors);
  }, [d.list, ctx]);
  const c72 = d.metric('visitors.contacted72h');
  return (
    <>
      <KeyMessage>{c72.state === 'ok' || c72.state === 'too-few' ? `${c72.display} of visitors whose 72 hours have passed were contacted in time${changePhrase(c72)}.` : `Contacted within 72 hours: ${c72.display}.`}</KeyMessage>
      <KpiRow search={search} results={['visitors.contacted72h', 'visitors.timeToContact', 'visitors.followUpOutcomes', 'visitors.secondVisit'].map((k) => d.metric(k))} />
      <SpeedCard d={d} search={search} open={open} />
      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          accent={colorAt(8)}
          title="How follow up ended"
          unit="Visitors whose 72 hours have passed"
          period={d.period.label}
          metricKey="visitors.followUpOutcomes"
          tab="visitors"
          search={search}
          summary={outcomes.map((o) => `${o.label}: ${o.value}`).join('; ')}
          table={{ headers: ['Outcome', 'Visitors'], rows: outcomes.map((o) => [o.label, o.value]) }}
        >
          <BarList items={outcomes.map((o) => ({ key: o.key, label: o.label, value: o.value, onOpen: () => open({ title: o.label, people: o.people ?? [], kind: 'visitors' }) }))} />
        </ChartCard>
        <ChartCard
          accent={colorAt(9)}
          title="Follow up by owner"
          unit="Visitors contacted within 72 hours"
          period={d.period.label}
          metricKey="visitors.contacted72h"
          tab="visitors"
          search={search}
          summary={owners.map((o) => `${o.owner}: ${o.inTime} of ${o.judged}`).join('; ')}
          table={{ headers: ['Owner', 'Visitors', 'Contacted in time', 'Judged'], rows: owners.map((o) => [o.owner, o.visitors, o.inTime, o.judged]) }}
          note="This shows workload, not a ranking of people."
        >
          <BarList max={1} items={owners.slice(0, 10).map((o) => ({ key: o.owner, label: `${o.owner} (${fmtCount(o.visitors)})`, value: o.judged ? o.inTime / o.judged : 0, display: o.judged >= 20 ? `${fmtPct(o.inTime / o.judged)} (${o.inTime} of ${o.judged})` : `${o.inTime} of ${o.judged}` }))} />
        </ChartCard>
      </div>
      <InsightPanel ctx={ctx} page="visitors" onPeople={open} />
      <AttentionList items={visitorAttention(d, open).slice(0, 1)} empty="Every visitor has been contacted." />
      <VisitorTable ctx={ctx} d={d} />
      {modal}
    </>
  );
}

export function VisitorsStages({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useVisitors(ctx);
  const { open, modal } = usePeople(ctx);
  // Stage times need a long window to be steady: at least 26 weeks.
  const window = useMemo(() => (d.period.weeks && d.period.weeks >= 26 ? d.period : { ...d.period, from: addDays(d.period.to, -181), label: `26 weeks to ${fmtDay(d.period.to)}` }), [d.period]);
  const times = useMemo(() => X.stageTimes(ctx, window, d.branches), [ctx, window, d.branches]);
  const byStage = X.PATH_STAGES.slice(0, -1).map((s) => ({ ...s, list: d.stalled.filter((x) => x.stage === s.id) }));
  const worst = [...byStage].sort((a, b) => b.list.length - a.list.length)[0];
  const allowed = new Set<BranchId>(ctx.viewer.names.visitors);
  return (
    <>
      <KeyMessage>{d.stalled.length ? `${fmtCount(d.stalled.length)} people are stalled in the pathway; the most are at ${worst.label} (${fmtCount(worst.list.length)}).` : 'No one is stalled in the pathway.'}</KeyMessage>
      <KpiRow search={search} results={['visitors.stageDays', 'visitors.funnel', 'visitors.thirdVisit', 'visitors.secondVisit'].map((k) => d.metric(k))} />
      <ChartCard
        accent={colorAt(10)}
        title={worst?.list.length ? `Most stalled people are at ${worst.label}` : 'Stalled people by stage'}
        unit="People longer than the stall limit in Settings"
        period={`Today, ${fmtDay(ctx.idx.ds.today)}`}
        metricKey="visitors.stageDays"
        tab="visitors"
        search={search}
        summary={byStage.map((s) => `${s.label}: ${s.list.length}`).join('; ')}
        table={{ headers: ['Stage', 'Stalled', 'Limit (days)'], rows: byStage.map((s) => [s.label, s.list.length, ctx.settings.stall[s.id] ?? null]) }}
        note="Only people still coming (a visit in the last 8 weeks) or members count. One-time visitors who never returned are not counted as stalled."
      >
        <BarList colors={FUNNEL_COLORS} items={byStage.map((s) => ({ key: s.id, label: s.label, value: s.list.length, sub: `Limit ${ctx.settings.stall[s.id] ?? '–'} days`, onOpen: () => open({ title: `Stalled at ${s.label}`, people: s.list.map((x) => x.person), kind: 'visitors', detail: (i) => `${s.list.find((x) => x.person === i)!.days} days` }) }))} />
      </ChartCard>
      <ChartCard
        accent={colorAt(11)}
        title="Typical days from one stage to the next"
        unit="Median days, for moves finished in the window"
        period={window.label}
        metricKey="visitors.stageDays"
        tab="visitors"
        search={search}
        summary={times.map((t) => `${t.label}: ${t.median ?? 'too few'} days`).join('; ')}
        table={{ headers: ['Move', 'Median days', 'People'], rows: times.map((t) => [t.label, t.median, t.people]) }}
        note="Fewer than 5 people: too few for a typical time."
      >
        <BarList items={times.map((t) => ({ key: t.stage, label: t.label, value: t.median ?? 0, display: t.median === null ? `Too few (${t.people})` : `${Math.round(t.median)} days`, sub: `${fmtCount(t.people)} people` }))} />
      </ChartCard>
      <InsightPanel ctx={ctx} page="visitors" onPeople={open} />
      <DetailTable
        title="Stalled people"
        download="stalled people"
        caption="People stalled in the pathway"
        rows={d.stalled.filter((s) => allowed.has(s.branchId))}
        empty={d.stalled.length ? 'These people are in branches whose records are not open to your role.' : 'No one is stalled.'}
        columns={[
          { key: 'name', label: 'Name', value: (s) => ctx.idx.ds.people[s.person].name },
          { key: 'branch', label: 'Branch', value: (s) => scopeName(s.branchId) },
          { key: 'stage', label: 'Stage', value: (s) => X.PATH_STAGES.find((x) => x.id === s.stage)!.label },
          { key: 'since', label: 'Since', value: (s) => fmtDay(s.since) },
          { key: 'days', label: 'Days', numeric: true, value: (s) => s.days },
          { key: 'owner', label: 'Owner', value: (s) => s.owner ?? 'No owner' },
        ]}
      />
      {modal}
    </>
  );
}
