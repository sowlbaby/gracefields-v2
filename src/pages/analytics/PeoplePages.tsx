import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { scopeName } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import { activityBreakdown, Ctx } from '../../analytics/service';
import * as Y from '../../analytics/explore4';
import { branchOn } from '../../analytics/generate';
import { fmtCount, fmtPct } from '../../analytics/rules';
import { addMonths, fmtDay, fmtMonth, monthEnd, monthOf } from '../../analytics/time';
import { MembershipEvent } from '../../analytics/types';
import { AttentionItem, AttentionList, BarList, ChartCard, DetailTable, GrowthBridge, HeatGrid, KeyMessage, KpiRow, ShareGrid, TimeChart } from '../../components/analytics/AnalyticsCharts';
import { BRAND, colorAt } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { usePageCtx, usePeople } from './pageKit';

type Open = ReturnType<typeof usePeople>['open'];

function usePeopleData(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    const bridge = Y.growthBridge(ctx, period, branches);
    const movement = Y.statusMovement(ctx, period, branches);
    const retention = Y.retentionGrid(ctx, branches);
    const notInGroup = Y.notInGroupPeople(ctx, period, branches);
    const activity = activityBreakdown(ctx).parts;
    return { ...pc, bridge, movement, retention, notInGroup, activity };
  }, [ctx, pc, period, branches]);
}

type PData = ReturnType<typeof usePeopleData>;

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtCount(Math.abs(n))}`;
const total = (xs: { value: number }[]) => xs.reduce((n, x) => n + x.value, 0);

/** Moves to a lower status: the people to check on. */
const downward = (m: Y.Movement) => (m.from === 'Active' && (m.to === 'At risk' || m.to === 'Inactive')) || (m.from === 'At risk' && m.to === 'Inactive');

function peopleAttention(d: PData, open: Open): AttentionItem[] {
  const down = d.movement.filter(downward).flatMap((m) => m.people);
  const drifted = driftedNewMembers(d);
  return [
    { key: 'down', title: 'members became less active this period', detail: 'Active to At risk or Inactive, or At risk to Inactive. For care, not discipline.', count: down.length, actions: [{ label: 'See people', onClick: () => open({ title: 'Became less active', people: down, kind: 'people' }) }] },
    { key: 'drift', title: 'members who joined 3 to 12 months ago are no longer Active', detail: 'New members drift most in their first year.', count: drifted.length, actions: [{ label: 'See people', onClick: () => open({ title: 'New members no longer Active', people: drifted, kind: 'people' }) }] },
    { key: 'no-group', title: 'members are not in any group', detail: 'No Homecell, department or prayer group. Group lists are as they are today.', count: d.notInGroup.length, actions: [{ label: 'See people', onClick: () => open({ title: 'Not in any group', people: d.notInGroup.map((m) => m.i), kind: 'people' }) }, { label: 'Open groups', to: '/groups' }] },
  ];
}

/** Members admitted 3 to 12 months before today who are not Active now. */
function driftedNewMembers(d: PData): number[] {
  const today = d.period.to;
  const recent = d.retention.filter((r) => r.month >= addMonths(monthOf(today), -12) && monthEnd(addMonths(r.month, 3)) <= today);
  return recent.flatMap((r) => r.people);
}

function BridgeCard({ d, search, open, accent }: { d: PData; search: string; open: Open; accent: string }) {
  const b = d.bridge;
  const net = total(b.gains) - total(b.losses);
  const gains = total(b.gains);
  const losses = total(b.losses);
  const title = net === 0 ? 'Membership held steady' : `Membership ${net > 0 ? 'grew' : 'fell'} by ${fmtCount(Math.abs(net))}: ${fmtCount(gains)} gained, ${fmtCount(losses)} lost`;
  return (
    <ChartCard
      accent={accent}
      title={title}
      unit="Members"
      period={d.period.label}
      metricKey="people.netGrowth"
      tab="people"
      search={search}
      summary={`Start ${b.start}, ${b.gains.map((g) => `${g.label} ${g.value}`).join(', ')}, ${b.losses.map((l) => `${l.label} ${l.value}`).join(', ')}, end ${b.end}.`}
      table={{ headers: ['Step', 'Members'], rows: [['Members at the start', b.start], ...b.gains.map((g) => [g.label, `+${g.value}`]), ...b.losses.map((l) => [l.label, `−${l.value}`]), ['Members at the end', b.end]] }}
      note={[b.internal ? `${fmtCount(b.internal)} moved between branches in view: they count as in and out, so they cancel.` : '', b.unexplained ? `${fmtCount(Math.abs(b.unexplained))} change${Math.abs(b.unexplained) === 1 ? ' is' : 's are'} not explained by a recorded event.` : ''].filter(Boolean).join(' ') || undefined}
    >
      <GrowthBridge
        start={b.start}
        end={b.end}
        startLabel={`Members on ${fmtDay(addDaysIso(d.period.from, -1))}`}
        endLabel={`Members on ${fmtDay(d.period.to)}`}
        steps={[...b.gains.map((g) => ({ label: g.label, value: g.value, kind: 'gain' as const, onOpen: () => open({ title: g.label, people: g.people ?? [], kind: 'people' }) })), ...b.losses.map((l) => ({ label: l.label, value: l.value, kind: 'loss' as const, onOpen: () => open({ title: l.label, people: l.people ?? [], kind: 'people' }) }))]}
      />
    </ChartCard>
  );
}

const addDaysIso = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

function BreakdownCard({ ctx, d, by, title, search, open, accent }: { ctx: Ctx; d: PData; by: Y.Breakdown; title: string; search: string; open: Open; accent: string }) {
  const parts = useMemo(() => Y.memberParts(ctx, d.period, d.branches, by, scopeName), [ctx, d.period, d.branches, by]);
  const all = total(parts);
  const top = [...parts].sort((a, b) => b.value - a.value)[0];
  return (
    <ChartCard
      accent={accent}
      title={top && all ? `${title}: most are ${by === 'branch' ? `at ${top.label.replace(/ \(.*\)/, '')}` : top.label.replace(/ \(.*\)/, '').toLowerCase()} (${fmtPct(top.value / all)})` : title}
      unit="Members"
      period={`On ${fmtDay(d.period.to)}`}
      metricKey="people.members"
      tab="people"
      search={search}
      summary={parts.map((p) => `${p.label}: ${p.value}`).join('; ')}
      table={{ headers: [title, 'Members', 'Share'], rows: parts.map((p) => [p.label, p.value, all ? fmtPct(p.value / all) : '']) }}
    >
      <BarList items={parts.map((p) => ({ key: p.key, label: p.label, value: p.value, display: `${fmtCount(p.value)} (${all ? fmtPct(p.value / all) : '0%'})`, onOpen: () => open({ title: `${title}: ${p.label}`, people: p.people ?? [], kind: 'people' }) }))} />
    </ChartCard>
  );
}

function AgeGenderCard({ ctx, d, search, accent }: { ctx: Ctx; d: PData; search: string; accent: string }) {
  const rows = useMemo(() => Y.ageGenderByBranch(ctx, d.period, d.branches), [ctx, d.period, d.branches]);
  const short = (label: string) => label.replace(/ \(.*\)/, '');
  return (
    <ChartCard
      accent={accent}
      title="Age and gender by branch"
      unit="Members in each age band; last column is the share of women"
      period={`On ${fmtDay(d.period.to)}`}
      metricKey="people.members"
      tab="people"
      search={search}
      summary="Members in each age band for each branch, with the share of women."
      table={{ headers: ['Branch', ...rows[0]?.bands.map((b) => short(b.label)) ?? [], 'Women'], rows: rows.map((r) => [scopeName(r.branchId), ...r.bands.map((b) => b.women + b.men), r.total ? fmtPct(r.bands.reduce((n, b) => n + b.women, 0) / r.total) : '']) }}
    >
      <HeatGrid
        caption="Members by age band and branch"
        columns={rows[0]?.bands.map((b) => short(b.label)) ?? []}
        rows={rows.map((r) => ({ label: `${scopeName(r.branchId)} · ${r.total ? fmtPct(r.bands.reduce((n, b) => n + b.women, 0) / r.total) : '0%'} women`, cells: r.bands.map((b) => ({ value: b.women + b.men, title: `${b.women} women, ${b.men} men` })) }))}
      />
    </ChartCard>
  );
}

function ActivityCard({ d, search, open, accent }: { d: PData; search: string; open: Open; accent: string }) {
  const all = total(d.activity);
  const active = d.activity.find((p) => p.key === 'Active');
  return (
    <ChartCard
      accent={accent}
      title={active && all ? `${fmtPct(active.value / all)} of members are Active` : 'Activity status'}
      unit="Members"
      period={`On ${fmtDay(d.period.to)}`}
      metricKey="people.activityMix"
      tab="people"
      search={search}
      summary={d.activity.map((p) => `${p.label}: ${p.value}`).join('; ')}
      table={{ headers: ['Status', 'Members'], rows: d.activity.map((p) => [p.label, p.value]) }}
    >
      <BarList colors={['#3BA776', BRAND.amber, BRAND.coral, '#8A919A']} items={d.activity.map((p) => ({ key: p.key, label: p.label, value: p.value, display: `${fmtCount(p.value)} (${all ? fmtPct(p.value / all) : '0%'})` }))} />
      <span className="sr-only">{open.length}</span>
    </ChartCard>
  );
}

function MovementCard({ d, search, open, accent }: { d: PData; search: string; open: Open; accent: string }) {
  const froms = ['Active', 'At risk', 'Inactive', 'Exempt', 'Not a member'] as const;
  const tos = ['Active', 'At risk', 'Inactive', 'Exempt', 'No longer a member'] as const;
  const cell = (f: string, t: string) => d.movement.find((m) => m.from === f && m.to === t);
  const down = d.movement.filter(downward).reduce((n, m) => n + m.people.length, 0);
  const up = d.movement.filter((m) => (m.from === 'Inactive' && (m.to === 'At risk' || m.to === 'Active')) || (m.from === 'At risk' && m.to === 'Active')).reduce((n, m) => n + m.people.length, 0);
  return (
    <ChartCard
      accent={accent}
      title={`${fmtCount(up)} members became more active and ${fmtCount(down)} less active`}
      unit="Members by status at the start (rows) and the end (columns)"
      period={d.period.label}
      metricKey="people.statusMovement"
      tab="people"
      search={search}
      summary={`${up} became more active, ${down} less active.`}
      table={{ headers: ['At the start', ...tos], rows: froms.map((f) => [f, ...tos.map((t) => cell(f, t)?.people.length ?? 0)]) }}
      note="The diagonal is people whose status did not change. Click a number to see the people."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] border-separate border-spacing-1 text-[12.5px]">
          <caption className="sr-only">Status at the start against status at the end</caption>
          <thead>
            <tr>
              <th scope="col" className="px-2 py-1 text-left font-bold text-[#5C636B]">Start ↓ · End →</th>
              {tos.map((t) => <th key={t} scope="col" className="px-2 py-1 text-center font-bold text-[#5C636B]">{t}</th>)}
            </tr>
          </thead>
          <tbody>
            {froms.map((f) => (
              <tr key={f}>
                <th scope="row" className="whitespace-nowrap px-2 py-1.5 text-left font-semibold text-[#1B2A4E]">{f}</th>
                {tos.map((t) => {
                  const c = cell(f, t);
                  const n = c?.people.length ?? 0;
                  const same = f === t;
                  const worse = c && downward(c);
                  const better = (f === 'Inactive' && (t === 'At risk' || t === 'Active')) || (f === 'At risk' && t === 'Active');
                  const bg = !n ? '#F7F8FB' : same ? '#E8EEFA' : worse ? '#FDECEA' : better ? '#E6F4EA' : '#FFF3E0';
                  return (
                    <td key={t} className="rounded-[8px] px-2 py-1.5 text-center font-bold tabular-nums" style={{ backgroundColor: bg }}>
                      {n ? <button type="button" onClick={() => open({ title: `${f} to ${t}`, people: c!.people, kind: 'people' })} className="text-[#1B2A4E] hover:underline">{fmtCount(n)}</button> : <span className="text-[#B6BDC7]">0</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartCard>
  );
}

function RetentionCard({ d, search, open, accent }: { d: PData; search: string; open: Open; accent: string }) {
  const rows = d.retention;
  // The step where the average share Active drops the most.
  const avg = Y.RETENTION_STEPS.map((_, k) => { const xs = rows.map((r) => r.at[k]).filter((x): x is number => x !== null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; });
  let worst = -1;
  let drop = 0;
  for (let k = 1; k < avg.length; k++) if (avg[k] !== null && avg[k - 1] !== null && avg[k - 1]! - avg[k]! > drop) { drop = avg[k - 1]! - avg[k]!; worst = k; }
  const title = worst > 0 ? `New members drift most between ${Y.RETENTION_STEPS[worst - 1]} and ${Y.RETENTION_STEPS[worst]} months (${fmtPct(avg[worst - 1]!)} to ${fmtPct(avg[worst]!)} Active)` : 'Members still Active after joining';
  return (
    <ChartCard
      accent={accent}
      title={title}
      unit="Share of each month's new members who are Active"
      period="Members admitted in the last 15 months"
      metricKey="people.retention"
      tab="people"
      search={search}
      summary="Each row is the members admitted in one month; columns show the share still Active after 3, 6, 9 and 12 months."
      table={{ headers: ['Joined', 'Admitted', 'Relocated or died', ...Y.RETENTION_STEPS.map((s) => `${s} months`)], rows: rows.map((r) => [fmtMonth(r.month), r.admitted, r.excluded, ...r.at.map((x) => (x === null ? 'Too early' : fmtPct(x)))]) }}
      note="Relocated and deceased members are left out of each share and counted in their own column. Only months in which members were admitted are shown."
    >
      <ShareGrid
        caption="Share of new members still Active"
        columns={['Joined', ...Y.RETENTION_STEPS.map((s) => `After ${s} months`)]}
        rows={rows.map((r) => ({ label: fmtMonth(r.month), lead: `${fmtCount(r.admitted)} joined${r.excluded ? ` · ${r.excluded} relocated or died` : ''}`, cells: r.at, onOpen: () => open({ title: `Admitted in ${fmtMonth(r.month)}`, people: r.people, kind: 'people' }) }))}
      />
    </ChartCard>
  );
}

function MonthlyChangeCard({ ctx, d, search, accent }: { ctx: Ctx; d: PData; search: string; accent: string }) {
  const series = useMemo(() => {
    const set = new Set<string>(d.branches);
    const months: string[] = [];
    for (let m = monthOf(ctx.idx.ds.start); m <= monthOf(d.period.to); m = addMonths(m, 1)) months.push(m);
    const ev = ctx.idx.ds.events.filter((e) => set.has(e.branchId));
    const n = (m: string, kinds: string[]) => ev.filter((e) => monthOf(e.date) === m && kinds.includes(e.kind)).length;
    const pt = (kinds: string[]) => months.map((m) => ({ date: monthEnd(m) > ctx.idx.ds.today ? ctx.idx.ds.today : monthEnd(m), value: n(m, kinds) }));
    return [
      { key: 'gains', label: 'Joined, transferred in or returned', color: '#3BA776', points: pt(Y.GAINS) },
      { key: 'losses', label: 'Left, transferred out, relocated or died', color: BRAND.coral, points: pt(Y.LOSSES) },
    ];
  }, [ctx, d.branches, d.period.to]);
  const g = total(series[0].points.slice(-6));
  const l = total(series[1].points.slice(-6));
  const g0 = total(series[0].points.slice(-12, -6));
  const l0 = total(series[1].points.slice(-12, -6));
  const title = g0 + l0 ? `Last 6 months: ${fmtCount(g)} gained (was ${fmtCount(g0)}), ${fmtCount(l)} lost (was ${fmtCount(l0)})` : 'Members gained and lost each month';
  return (
    <ChartCard
      accent={accent}
      title={title}
      unit="Members per month"
      period="Since the records start"
      metricKey="people.netGrowth"
      tab="people"
      search={search}
      summary={title}
      table={{ headers: ['Month', 'Gained', 'Lost'], rows: series[0].points.map((p, k) => [fmtMonth(p.date.slice(0, 7)), p.value, series[1].points[k].value]) }}
      note="Most people join after Encounter and pass out together, so gains come in steps."
    >
      <TimeChart series={series} unit="Members" showSpecial={false} />
    </ChartCard>
  );
}

function BranchTable({ ctx, d }: { ctx: Ctx; d: PData }) {
  const rows = useMemo(
    () =>
      d.branches.map((b) => {
        const br = Y.growthBridge(ctx, d.period, [b]);
        const noGroup = d.notInGroup.filter((m) => branchOn(m, d.period.to) === b).length;
        return { b, start: br.start, end: br.end, gained: total(br.gains), lost: total(br.losses), noGroup };
      }),
    [ctx, d],
  );
  return (
    <DetailTable
      title="Members by branch"
      download={`members by branch ${d.period.label}`}
      caption="Members, gains and losses by branch"
      rows={rows}
      columns={[
        { key: 'branch', label: 'Branch', value: (r) => scopeName(r.b) },
        { key: 'start', label: 'At the start', numeric: true, value: (r) => r.start },
        { key: 'gained', label: 'Gained', numeric: true, value: (r) => r.gained },
        { key: 'lost', label: 'Lost', numeric: true, value: (r) => r.lost },
        { key: 'end', label: 'At the end', numeric: true, value: (r) => r.end },
        { key: 'net', label: 'Net', numeric: true, value: (r) => signed(r.end - r.start) },
        { key: 'nogroup', label: 'Not in a group', numeric: true, value: (r) => r.noGroup },
      ]}
    />
  );
}

/* ---------------- pages ---------------- */

export function PeopleOverview({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = usePeopleData(ctx);
  const { open, modal } = usePeople(ctx);
  const net = total(d.bridge.gains) - total(d.bridge.losses);
  return (
    <>
      <KpiRow search={search} results={['people.members', 'people.netGrowth', 'people.active', 'people.retention'].map((k) => d.metric(k))} />
      <KeyMessage>
        {fmtCount(d.bridge.end)} members on {fmtDay(d.period.to)}, {net === 0 ? 'the same as' : `${signed(net)} from`} the start of the period: {fmtCount(total(d.bridge.gains))} gained and {fmtCount(total(d.bridge.losses))} lost.
      </KeyMessage>
      <BridgeCard d={d} search={search} open={open} accent={colorAt(0)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <ActivityCard d={d} search={search} open={open} accent={colorAt(1)} />
        <BreakdownCard ctx={ctx} d={d} by="branch" title="Members by branch" search={search} open={open} accent={colorAt(2)} />
        <AgeGenderCard ctx={ctx} d={d} search={search} accent={colorAt(3)} />
        <BreakdownCard ctx={ctx} d={d} by="marital" title="Marital status" search={search} open={open} accent={colorAt(4)} />
      </div>
      <InsightPanel ctx={ctx} page="people" onPeople={open} />
      <AttentionList items={peopleAttention(d, open)} empty="No one needs attention right now." />
      <BranchTable ctx={ctx} d={d} />
      {modal}
    </>
  );
}

export function PeopleGrowth({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = usePeopleData(ctx);
  const { open, modal } = usePeople(ctx);
  const set = new Set<string>(d.branches);
  const allowed = new Set<BranchId>(ctx.viewer.names.people);
  const events = ctx.idx.ds.events.filter((e) => e.date >= d.period.from && e.date <= d.period.to && set.has(e.branchId)).reverse();
  return (
    <>
      <KpiRow search={search} results={['people.netGrowth', 'people.members', 'people.retention', 'people.notInGroup'].map((k) => d.metric(k))} />
      <KeyMessage>{growthMessage(d)}</KeyMessage>
      <BridgeCard d={d} search={search} open={open} accent={colorAt(0)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <MonthlyChangeCard ctx={ctx} d={d} search={search} accent={colorAt(1)} />
        <BreakdownCard ctx={ctx} d={d} by="age" title="Members by age" search={search} open={open} accent={colorAt(3)} />
      </div>
      <InsightPanel ctx={ctx} page="people" onPeople={open} />
      <DetailTable<MembershipEvent>
        title="Membership changes"
        download={`membership changes ${d.period.label}`}
        caption="Joins, transfers, returns and exits in the period"
        rows={events.filter((e) => allowed.has(e.branchId))}
        empty={events.length ? 'These changes are in branches whose records are not open to your role.' : 'No membership changes in this period.'}
        columns={[
          { key: 'date', label: 'Date', value: (e) => fmtDay(e.date) },
          { key: 'name', label: 'Name', value: (e) => ctx.idx.ds.people[e.person].name },
          { key: 'branch', label: 'Branch', value: (e) => scopeName(e.branchId) },
          { key: 'kind', label: 'Change', value: (e) => Y.EVENT_LABEL[e.kind] },
        ]}
      />
      {modal}
    </>
  );
}

function growthMessage(d: PData) {
  const g = d.bridge.gains;
  const l = d.bridge.losses;
  const joined = g.find((x) => x.key === 'joined')!.value;
  const left = l.filter((x) => x.key === 'left' || x.key === 'relocated').reduce((n, x) => n + x.value, 0);
  return `${fmtCount(total(g))} gained (${fmtCount(joined)} joined) and ${fmtCount(total(l))} lost (${fmtCount(left)} left or relocated) in ${d.period.label.toLowerCase().startsWith('last') ? 'the ' : ''}${d.period.label.charAt(0).toLowerCase()}${d.period.label.slice(1)}.`;
}

export function PeopleStatus({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = usePeopleData(ctx);
  const { open, modal } = usePeople(ctx);
  const sm = d.metric('people.statusMovement');
  return (
    <>
      <KpiRow search={search} results={['people.active', 'people.statusMovement', 'people.members', 'people.notInGroup'].map((k) => d.metric(k))} />
      <KeyMessage>{sm.state === 'ok' ? `${sm.note} Status is worked out from Sunday attendance, tithe and serving, using the rule in Settings.` : `Status movement: ${sm.display}. ${sm.note ?? ''}`}</KeyMessage>
      <MovementCard d={d} search={search} open={open} accent={colorAt(0)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <ActivityCard d={d} search={search} open={open} accent={colorAt(1)} />
        <BreakdownCard ctx={ctx} d={d} by="branch" title="Members by branch" search={search} open={open} accent={colorAt(2)} />
      </div>
      <InsightPanel ctx={ctx} page="people" onPeople={open} />
      <AttentionList items={peopleAttention(d, open).slice(0, 1)} empty="No one became less active." />
      {modal}
    </>
  );
}

export function PeopleRetention({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = usePeopleData(ctx);
  const { open, modal } = usePeople(ctx);
  const r = d.metric('people.retention');
  return (
    <>
      <KpiRow search={search} results={['people.retention', 'people.netGrowth', 'people.active', 'people.members'].map((k) => d.metric(k))} />
      <KeyMessage>{r.state === 'ok' || r.state === 'too-few' ? `${r.display.replace(/ \(.*\)/, '')} of members admitted a year ago are still Active. ${r.note ?? ''}` : `First year retention: ${r.display}. ${r.note ?? ''}`}</KeyMessage>
      <RetentionCard d={d} search={search} open={open} accent={colorAt(0)} />
      <InsightPanel ctx={ctx} page="people" onPeople={open} />
      <AttentionList items={peopleAttention(d, open).slice(1, 2)} empty="Every new member is still Active." />
      {modal}
    </>
  );
}

export function PeopleProfiles({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = usePeopleData(ctx);
  const { open, modal } = usePeople(ctx);
  const gaps = useMemo(() => Y.gapParts(ctx, d.period, d.branches), [ctx, d.period, d.branches]);
  const rows = useMemo(() => Y.profileRows(ctx, d.period, d.branches), [ctx, d.period, d.branches]);
  const pairs = useMemo(() => Y.duplicatePairs(ctx, d.branches), [ctx, d.branches]);
  const byBranch = d.branches.map((b) => { const mine = rows.filter((r) => r.branch === b); return { key: b, label: scopeName(b), value: mine.length ? mine.filter((r) => !r.gaps.length).length / mine.length : 0, n: mine.length }; });
  const cp = d.metric('people.completeProfiles');
  const allowed = new Set<BranchId>(ctx.viewer.names.people);
  const last = (i: number) => { const b = ctx.idx.ds.people[i].branches; return b[b.length - 1].branchId; };
  const lowest = [...byBranch].filter((b) => b.n).sort((a, b) => a.value - b.value)[0];
  return (
    <>
      <KpiRow search={search} results={['people.completeProfiles', 'people.duplicates', 'people.notInGroup', 'people.members'].map((k) => d.metric(k))} />
      <KeyMessage>{cp.state === 'ok' ? `${cp.display.replace(/ \(.*\)/, '')} of member records are complete.${lowest ? ` ${lowest.label} has the most gaps (${fmtPct(lowest.value)} complete).` : ''}` : `Complete profiles: ${cp.display}.`}</KeyMessage>
      <ChartCard
        accent={colorAt(0)}
        title={`${fmtCount(rows.filter((r) => r.gaps.length).length)} member records are missing something`}
        unit="Member records"
        period={`On ${fmtDay(d.period.to)}`}
        metricKey="people.completeProfiles"
        tab="people"
        search={search}
        summary={gaps.map((g) => `${g.label}: ${g.value}`).join('; ')}
        table={{ headers: ['Missing', 'Records'], rows: gaps.map((g) => [g.label, g.value]) }}
        note="A record can miss more than one thing, so these add up to more than the records with gaps."
      >
        <BarList colors={[BRAND.coral, BRAND.amber, BRAND.plum, BRAND.sky]} items={gaps.map((g) => ({ key: g.key, label: g.label, value: g.value, onOpen: () => open({ title: g.label, people: g.people ?? [], kind: 'people' }) }))} />
      </ChartCard>
      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          accent={colorAt(1)}
          title="Complete records by branch"
          unit="Share of member records with nothing missing"
          period={`On ${fmtDay(d.period.to)}`}
          metricKey="people.completeProfiles"
          tab="people"
          search={search}
          summary={byBranch.map((b) => `${b.label}: ${fmtPct(b.value)}`).join('; ')}
          table={{ headers: ['Branch', 'Complete', 'Records'], rows: byBranch.map((b) => [b.label, fmtPct(b.value), b.n]) }}
        >
          <BarList max={1} items={byBranch.map((b) => ({ key: b.key, label: b.label, value: b.value, display: fmtPct(b.value) }))} colors={byBranch.map((b) => (b.value < 0.8 ? BRAND.amber : '#3BA776'))} />
        </ChartCard>
        <ChartCard
          accent={colorAt(2)}
          title={`${fmtCount(pairs.length)} possible duplicate pairs to check`}
          unit="Pairs at or above the match strength in Settings"
          period="All records"
          metricKey="people.duplicates"
          tab="people"
          search={search}
          summary={`${pairs.length} possible duplicate pairs.`}
          table={{ headers: ['Strength', 'Pairs'], rows: [['75% and over', pairs.filter((p) => p.strength >= 75).length], ['60% to 74%', pairs.filter((p) => p.strength >= 60 && p.strength < 75).length], ['Below 60%', pairs.filter((p) => p.strength < 60).length]] }}
        >
          <BarList colors={[BRAND.coral, BRAND.amber, BRAND.sky]} items={[['strong', '75% and over', pairs.filter((p) => p.strength >= 75)], ['medium', '60% to 74%', pairs.filter((p) => p.strength >= 60 && p.strength < 75)], ['weak', 'Below 60%', pairs.filter((p) => p.strength < 60)]].map(([k, label, ps]) => ({ key: k as string, label: label as string, value: (ps as typeof pairs).length }))} />
          <Link to="/people/duplicates" className="mt-3 inline-flex text-[12.5px] font-bold text-[#2B4373] hover:underline">Open the Duplicates page</Link>
        </ChartCard>
      </div>
      <InsightPanel ctx={ctx} page="people" onPeople={open} />
      <DetailTable
        title="Possible duplicates"
        download="possible duplicates"
        caption="Pairs of records that may be the same person"
        rows={pairs.filter((p) => allowed.has(last(p.a)) && allowed.has(last(p.b))).sort((a, b) => b.strength - a.strength)}
        empty={pairs.length ? 'These records are in branches not open to your role.' : 'No possible duplicates at the current match strength.'}
        columns={[
          { key: 'a', label: 'Record', value: (p) => ctx.idx.ds.people[p.a].name },
          { key: 'b', label: 'May be the same as', value: (p) => ctx.idx.ds.people[p.b].name },
          { key: 'branch', label: 'Branch', value: (p) => scopeName(last(p.a)) },
          { key: 'strength', label: 'Match strength', numeric: true, value: (p) => `${p.strength}%` },
        ]}
      />
      {modal}
    </>
  );
}
