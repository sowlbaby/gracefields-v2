import { useMemo } from 'react';
import { scopeName } from '../../settings/branches';
import { Ctx } from '../../analytics/service';
import * as Z from '../../analytics/explore5';
import { countGuard, FEWER_THAN_5, fmtCount, fmtPct, guardOne, isSuppressed, sayCount, suppressParts } from '../../analytics/rules';
import { BranchId } from '../../settings/types';
import { addMonths, fmtDay, fmtMonth, monthEnd, monthOf } from '../../analytics/time';
import { AttentionList, BarList, ChartCard, DetailTable, KeyMessage, KpiRow, TimeChart } from '../../components/analytics/AnalyticsCharts';
import { BRAND, colorAt } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { usePageCtx, usePeople } from './pageKit';

/** Response time bands, in days from opening to the first response. */
const RESPONSE_BANDS = [
  { key: 'same', label: 'Same day', min: 0, max: 0 },
  { key: '1-2', label: '1 to 2 days', min: 1, max: 2 },
  { key: '3-7', label: '3 to 7 days', min: 3, max: 7 },
  { key: '8+', label: 'More than 7 days', min: 8, max: Infinity },
];

function useCare(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    const s = Z.careSummary(ctx, period, branches);
    const all = Z.careIn(ctx, branches);
    const months: string[] = [];
    for (let m = addMonths(monthOf(period.to), -11); m <= monthOf(period.to); m = addMonths(m, 1)) months.push(m);
    const monthly = months.map((m) => ({ month: m, opened: all.filter((c) => monthOf(c.openedAt) === m).length, closed: all.filter((c) => c.closedAt && monthOf(c.closedAt) === m).length }));
    const reengaged = Z.reengagedPeople(ctx, period, branches);
    const casesOn = Z.casesOn(ctx, branches);
    // Guards count every branch open to the viewer, so the same cells stay hidden whatever the filter.
    const every = ctx.viewer.branches;
    const sAll = branches.length === every.length ? s : Z.careSummary(ctx, period, every);
    const backAll = branches.length === every.length ? reengaged : Z.reengagedPeople(ctx, period, every);
    const by = (items: { branchId: BranchId }[]) => (b: BranchId) => items.filter((c) => c.branchId === b).length;
    const guard = {
      open: countGuard(every, by(sAll.open)),
      opened: countGuard(every, by(sAll.opened)),
      closed: countGuard(every, by(sAll.closed)),
      waiting: countGuard(every, by(sAll.waiting)),
      back: countGuard(every, (b) => backAll.filter((i) => ctx.idx.ds.people[i].branches.at(-1)?.branchId === b).length),
    };
    return { ...pc, s, monthly, reengaged, casesOn, guard };
  }, [ctx, pc, period, branches]);
}

/* ---------------- page ---------------- */

export function CareOverview({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useCare(ctx);
  const { open, modal } = usePeople(ctx);
  const { s } = d;
  const { guard: g } = d;
  const types = Z.careTypesGuarded(ctx, d.period, d.branches, 'open');
  // "Other" says nothing about need, so the title names the largest real type.
  const named = types.filter((t) => t.label !== 'Other' && !t.hidden);
  const bands = suppressParts(RESPONSE_BANDS.map((b) => { const n = s.responseDays.filter((x) => x >= b.min && x <= b.max).length; return { key: b.key, label: b.label, value: n, people: n }; }));
  const waitingByBranch = d.branches.map((b) => ({ key: b, label: scopeName(b), value: g.waiting.cell(b), raw: s.waiting.filter((c) => c.branchId === b).length })).filter((x) => x.raw);
  const load = ctx.viewer.churchWide && d.casesOn ? suppressParts(Z.careLoadParts(ctx, d.period, d.branches).map((l) => ({ ...l, people: l.value }))) : [];
  const total = { open: g.open.total(d.branches), opened: g.opened.total(d.branches), closed: g.closed.total(d.branches), waiting: g.waiting.total(d.branches), back: g.back.total(d.branches) };
  const cell = (n: number | null) => n ?? FEWER_THAN_5;
  const smallNote = 'Any count under 5 is shown as "Fewer than 5", and when one is hidden the next smallest is too, so no request can be traced to a person.';
  const resp = d.metric('care.response');
  const point = (m: string) => (monthEnd(m) > d.period.to ? d.period.to : monthEnd(m));
  return (
    <>
      <KpiRow search={search} results={['care.open', 'care.response', 'care.reengaged', 'care.load'].map((k) => d.metric(k))} />
      <KeyMessage>
        {total.open === null ? 'Fewer than 5' : fmtCount(total.open)} {d.casesOn ? 'requests and cases are' : 'prayer requests are'} open on {fmtDay(d.period.to)}; {sayCount(total.opened)} came in and {sayCount(total.closed)} were closed in the period.
        {resp.state === 'ok' ? ` A typical first response took ${resp.display}.` : ''} {s.waiting.length ? `${total.waiting === null ? 'Fewer than 5' : fmtCount(total.waiting)} have waited more than 7 days.` : ''}
      </KeyMessage>
      <ChartCard
        accent={colorAt(0)}
        title={(() => { const last = d.monthly[d.monthly.length - 2]; return last ? `${fmtMonth(last.month)}: ${sayCount(guardOne(last.opened))} came in, ${sayCount(guardOne(last.closed))} closed` : 'Requests in and closed each month'; })()}
        unit="Requests and cases per month"
        period="Last 12 months"
        metricKey="care.open"
        tab="care"
        search={search}
        summary={d.monthly.map((m) => `${fmtMonth(m.month)}: ${sayCount(guardOne(m.opened))} in, ${sayCount(guardOne(m.closed))} closed`).join('; ')}
        table={{ headers: ['Month', 'Came in', 'Closed'], rows: d.monthly.map((m) => [fmtMonth(m.month), cell(guardOne(m.opened)), cell(guardOne(m.closed))]) }}
        note={`Counts only: no names, notes or content. Months with fewer than 5 are left as gaps. ${fmtCount(s.anonymous)} anonymous requests this period are in the totals only.${d.casesOn ? '' : ' Pastoral care cases appear once Pastoral care is switched on in Settings.'}`}
      >
        <TimeChart unit="Requests" showSpecial={false} series={[{ key: 'opened', label: 'Came in', color: BRAND.sky, points: d.monthly.map((m) => ({ date: point(m.month), value: guardOne(m.opened) })) }, { key: 'closed', label: 'Closed', color: '#3BA776', points: d.monthly.map((m) => ({ date: point(m.month), value: guardOne(m.closed) })) }]} />
      </ChartCard>
      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          accent={colorAt(1)}
          title={named[0] ? `${named[0].label} is the most common named type of open request (${named[0].value})` : 'Open requests by type'}
          unit="Open requests and cases"
          period={`On ${fmtDay(d.period.to)}`}
          metricKey="care.open"
          tab="care"
          search={search}
          summary={types.map((t) => `${t.label}: ${t.hidden ? 'fewer than 5' : t.value}`).join('; ')}
          table={{ headers: ['Type', 'Kind', 'Open'], rows: types.map((t) => [t.label, t.kind === 'case' ? 'Pastoral case' : 'Prayer request', t.hidden ? FEWER_THAN_5 : t.value]) }}
          note={types.some((t) => t.hidden) ? smallNote : undefined}
        >
          {types.length ? <BarList items={types.filter((t) => !t.hidden).map((t) => ({ key: t.key, label: t.label, value: t.value, sub: t.kind === 'case' ? 'Pastoral case' : 'Prayer request' }))} /> : <p className="text-[13px] text-[#5C636B]">Nothing open.</p>}
        </ChartCard>
        <ChartCard
          accent={colorAt(2)}
          title={s.responseDays.length >= 5 ? `${fmtPct(bands.slice(0, 2).reduce((n, b) => n + b.value, 0) / s.responseDays.length)} had a first response within 2 days` : 'Time to first response'}
          unit="Requests opened in the period, by days to first response"
          period={d.period.label}
          metricKey="care.response"
          tab="care"
          search={search}
          summary={bands.map((b) => `${b.label}: ${b.hidden ? 'fewer than 5' : b.value}`).join('; ')}
          table={{ headers: ['Time to first response', 'Requests'], rows: bands.map((b) => [b.label, b.hidden ? FEWER_THAN_5 : b.value]) }}
          note={bands.some((b) => b.hidden) ? smallNote : undefined}
        >
          <BarList colors={['#3BA776', BRAND.lime, BRAND.amber, BRAND.coral]} items={bands.map((b) => ({ ...b, value: b.hidden ? 0 : b.value, display: b.hidden ? FEWER_THAN_5 : undefined }))} />
        </ChartCard>
        <ChartCard
          accent={colorAt(3)}
          title={waitingByBranch.length ? `${total.waiting === null ? 'Fewer than 5' : fmtCount(total.waiting)} waiting more than 7 days for a first response` : 'Nobody has waited more than 7 days'}
          unit="Open requests with no response after 7 days"
          period={`On ${fmtDay(d.period.to)}`}
          metricKey="care.response"
          tab="care"
          search={search}
          summary={waitingByBranch.map((b) => `${b.label}: ${sayCount(b.value)}`).join('; ') || 'None.'}
          table={{ headers: ['Branch', 'Waiting'], rows: waitingByBranch.map((b) => [b.label, cell(b.value)]) }}
          note={waitingByBranch.some((b) => b.value === null) ? smallNote : undefined}
        >
          {waitingByBranch.length ? <BarList color={BRAND.coral} items={waitingByBranch.filter((b) => b.value !== null).map((b) => ({ key: b.key, label: b.label, value: b.value! }))} /> : <p className="text-[13px] text-[#5C636B]">Every open request has had a first response within 7 days.</p>}
        </ChartCard>
        <ChartCard
          accent={colorAt(4)}
          title={`${total.back === null ? 'Fewer than 5' : fmtCount(total.back)} At risk members became Active again`}
          unit="Members"
          period={d.period.label}
          metricKey="care.reengaged"
          tab="care"
          search={search}
          summary={`${sayCount(total.back)} members moved from At risk to Active.`}
          table={{ headers: ['Branch', 'Active again'], rows: d.branches.map((b) => [scopeName(b), cell(g.back.cell(b))]) }}
          note={`Contacts with absentees are not recorded yet, so the page cannot show which contacts helped.${d.branches.some((b) => g.back.cell(b) === null) ? ` ${smallNote}` : ''}`}
        >
          <BarList items={d.branches.map((b) => ({ key: b, label: scopeName(b), value: g.back.cell(b) ?? 0 })).filter((x) => x.value)} />
        </ChartCard>
        {load.length > 0 && (
          <ChartCard accent={colorAt(5)} title="Open pastoral cases for each carer" unit="Open cases" period={`On ${fmtDay(d.period.to)}`} metricKey="care.load" tab="care" search={search} summary={load.map((l) => `${l.label}: ${l.hidden ? 'fewer than 5' : l.value}`).join('; ')} table={{ headers: ['Carer', 'Open cases'], rows: load.map((l) => [l.label, l.hidden ? FEWER_THAN_5 : l.value]) }}>
            <BarList items={load.filter((l) => !l.hidden)} />
          </ChartCard>
        )}
      </div>
      <InsightPanel ctx={ctx} page="care" onPeople={open} />
      <AttentionList
        items={[
          { key: 'waiting', title: 'requests have waited more than 7 days for a first response', detail: waitingByBranch.map((b) => `${b.label} (${sayCount(b.value)})`).join(', ') || 'None.', count: s.waiting.length, countLabel: total.waiting === null && s.waiting.length ? FEWER_THAN_5 : undefined, actions: [{ label: 'Open prayer requests', to: '/prayer' }] },
          { key: 'back', title: 'At risk members became Active again', detail: 'A short note of thanks to whoever reached out encourages the team.', count: d.reengaged.length, countLabel: total.back === null && d.reengaged.length ? FEWER_THAN_5 : undefined, actions: [{ label: 'See people', onClick: () => open({ title: 'Active again', people: d.reengaged, kind: 'people' }) }] },
        ]}
        empty="Nothing in care needs attention right now."
      />
      <DetailTable
        title="Branches"
        download={`care by branch ${d.period.label}`}
        caption="Care counts by branch"
        rows={d.branches.map((b) => ({ b, open: g.open.cell(b), opened: g.opened.cell(b), closed: g.closed.cell(b), waiting: g.waiting.cell(b) }))}
        columns={[
          { key: 'branch', label: 'Branch', value: (r) => scopeName(r.b) },
          { key: 'open', label: 'Open', numeric: true, value: (r) => cell(r.open) },
          { key: 'opened', label: 'Came in', numeric: true, value: (r) => cell(r.opened) },
          { key: 'closed', label: 'Closed', numeric: true, value: (r) => cell(r.closed) },
          { key: 'waiting', label: 'Waiting over 7 days', numeric: true, value: (r) => cell(r.waiting) },
        ]}
      />
      {modal}
    </>
  );
}
