import { ForecastCard } from './ForecastCard';
import { useMemo } from 'react';
import { BranchId } from '../../settings/types';
import { scopeName } from '../../settings/branches';
import { Ctx } from '../../analytics/service';
import * as X from '../../analytics/explore';
import { sessionsIn } from '../../analytics/summaries';
import { fmtCount, fmtPct } from '../../analytics/rules';
import { fmtDay } from '../../analytics/time';
import { ASession, SERVICE_TYPE_LABEL, ServiceType } from '../../analytics/types';
import { attendanceOf } from '../../analytics/context';
import { AttentionList, BarList, ChartCard, DetailTable, HeatGrid, KeyMessage, KpiRow, TimeChart, TimeSeries } from '../../components/analytics/AnalyticsCharts';
import { colorAt, BRAND } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { changePhrase, findingTitle, messageFor, people, usePageCtx, usePeople } from './pageKit';

const SERVICE_COLOR: Record<ServiceType, string> = { sunday: '#1B2A4E', 'bible-study': '#7FA51F', midweek: '#F0A23B', special: '#A23B2C' };
const MAIN_TYPES: ServiceType[] = ['sunday', 'bible-study', 'midweek'];

function useAttendance(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, prev, branches } = pc;
  return useMemo(() => {
    const types = ctx.filters.service === 'all' ? MAIN_TYPES : [ctx.filters.service];
    const series: TimeSeries[] = types.map((t) => ({ key: t, label: SERVICE_TYPE_LABEL[t], color: SERVICE_COLOR[t], points: X.attendanceSeries(ctx, branches, period.from, period.to, t) }));
    const frequency = X.frequencyParts(ctx, period, branches);
    const overlap = X.overlapParts(ctx, period, branches);
    const grid = X.serviceGrid(ctx, period, branches);
    const absentees = X.absentees(ctx, period, branches);
    const lapsed = X.lapsedParts(ctx, period, branches);
    const decomposition = prev ? X.peopleTimesFrequency(ctx, period, prev, branches) : null;
    const sessions = sessionsIn(ctx.idx, branches, period.from, period.to, ctx.filters.service).sort((a, b) => b.date.localeCompare(a.date) || a.branchId.localeCompare(b.branchId));
    return { ...pc, series, frequency, overlap, grid, absentees, lapsed, decomposition, sessions };
  }, [ctx, pc, period, prev, branches]);
}

/* ---------------- shared cards ---------------- */

function TrendCard({ ctx, d, search }: { ctx: Ctx; d: ReturnType<typeof useAttendance>; search: string }) {
  const avg = d.metric('attendance.avgSunday');
  return (
    <ChartCard
      accent={colorAt(1)}
      title={findingTitle('Average Sunday attendance', avg, 'Attendance by service')}
      unit="People per service"
      period={d.period.label}
      metricKey="attendance.total"
      tab="attendance"
      search={search}
      summary={`Attendance per service date for ${d.series.map((s) => s.label).join(', ')}. Missing services are gaps.`}
      table={{ headers: ['Date', ...d.series.map((s) => s.label)], rows: [...new Set(d.series.flatMap((s) => s.points.map((p) => p.date)))].sort().map((date) => [fmtDay(date), ...d.series.map((s) => s.points.find((p) => p.date === date)?.value ?? null)]) }}
      note={ctx.filters.gender !== 'all' || ctx.filters.age !== 'all' || ctx.filters.category !== 'all' ? 'Headcounts are left out when filtering by person.' : undefined}
    >
      <TimeChart series={d.series} unit="people" />
    </ChartCard>
  );
}

function DecompositionCard({ d, search }: { d: ReturnType<typeof useAttendance>; search: string }) {
  const dec = d.decomposition;
  if (!dec || !d.prev) return null;
  const pct = (a: number, b: number) => (b ? `${a >= b ? '+' : '−'}${Math.abs(((a - b) / b) * 100).toFixed(1)}%` : 'no earlier figure');
  return (
    <ChartCard
      accent={colorAt(2)}
      title="Change split into people and how often they came"
      unit="Sunday services recorded by name"
      period={`${d.period.label}, compared with ${d.prev.label}`}
      metricKey="attendance.visitsPerPerson"
      tab="attendance"
      search={search}
      summary={`Different people ${pct(dec.now.people, dec.before.people)}, visits per person ${pct(dec.now.perPerson, dec.before.perPerson)}.`}
      table={{ headers: ['Measure', 'Before', 'Now'], rows: [['Different people', dec.before.people, dec.now.people], ['Visits per person', +dec.before.perPerson.toFixed(2), +dec.now.perPerson.toFixed(2)], ['Attendances', dec.before.attendances, dec.now.attendances]] }}
      note="Attendances = different people × visits per person. Only check ins by name are used."
    >
      <dl className="grid gap-4 sm:grid-cols-2">
        {[
          ['Different people', dec.before.people, dec.now.people, fmtCount],
          ['Visits per person', dec.before.perPerson, dec.now.perPerson, (v: number) => v.toFixed(1)],
        ].map(([label, before, now, f]) => (
          <div key={label as string} className={`rounded-[12px] p-4 ${label === 'Different people' ? 'bg-[#E8EEFA]' : 'bg-[#F1F8E0]'}`}>
            <dt className="text-[12.5px] font-bold text-[#5C636B]">{label as string}</dt>
            <dd className="mt-1 text-[20px] font-bold tabular-nums text-[#1B2A4E]">{(f as (v: number) => string)(now as number)}</dd>
            <dd className="text-[12.5px] text-[#5C636B]">was {(f as (v: number) => string)(before as number)} · {pct(now as number, before as number)}</dd>
          </div>
        ))}
      </dl>
    </ChartCard>
  );
}

function FrequencyCard({ ctx, d, search, open }: { ctx: Ctx; d: ReturnType<typeof useAttendance>; search: string; open: ReturnType<typeof usePeople>['open'] }) {
  const parts = d.frequency;
  const total = parts?.reduce((n, p) => n + p.value, 0) ?? 0;
  const top = parts ? [...parts].sort((a, b) => b.value - a.value)[0] : null;
  return (
    <ChartCard
      accent={colorAt(3)}
      title={parts && top && total ? `Most people came ${top.label.toLowerCase()}` : 'How often people came'}
      unit="Different people"
      period={d.period.label}
      metricKey="attendance.frequency"
      tab="attendance"
      search={search}
      summary={parts ? parts.map((p) => `${p.label}: ${p.value}`).join('; ') : 'Needs at least 4 weeks.'}
      table={{ headers: ['How often', 'People', 'Share'], rows: (parts ?? []).map((p) => [p.label, p.value, total ? fmtPct(p.value / total) : '']) }}
    >
      {parts ? (
        <BarList items={parts.map((p) => ({ key: p.key, label: p.label, value: p.value, display: `${fmtCount(p.value)} (${total ? fmtPct(p.value / total) : '0%'})`, onOpen: () => open({ title: `Came ${p.label.toLowerCase()}`, people: p.people ?? [], kind: 'people' }) }))} />
      ) : (
        <p className="text-[13px] text-[#5C636B]">Too early to judge: frequency needs at least 4 weeks.</p>
      )}
      {ctx.filters.service !== 'all' && ctx.filters.service !== 'sunday' && <p className="mt-2 text-[12.5px] text-[#5C636B]">Frequency is always worked out from Sunday services.</p>}
    </ChartCard>
  );
}

function OverlapCard({ d, search }: { d: ReturnType<typeof useAttendance>; search: string }) {
  const parts = d.overlap;
  return (
    <ChartCard
      accent={colorAt(4)}
      title="Bible study and the main service"
      unit="People per Sunday, added over the period"
      period={d.period.label}
      metricKey="attendance.overlap"
      tab="attendance"
      search={search}
      summary={parts ? parts.map((p) => `${p.label}: ${p.value}`).join('; ') : 'Not recorded.'}
      table={{ headers: ['Attended', 'People (added over Sundays)'], rows: (parts ?? []).map((p) => [p.label, p.value]) }}
      note="Someone at both counts once in different people for that day."
    >
      {parts ? <BarList items={parts.map((p) => ({ key: p.key, label: p.label, value: p.value }))} colors={[BRAND.blue, BRAND.teal, BRAND.green]} /> : <p className="text-[13px] text-[#5C636B]">Not recorded.</p>}
    </ChartCard>
  );
}

function GridCard({ d, search }: { d: ReturnType<typeof useAttendance>; search: string }) {
  return (
    <ChartCard
      accent={colorAt(5)}
      title="Average attendance by branch and service"
      unit="People per recorded service"
      period={d.period.label}
      metricKey="attendance.avgSunday"
      tab="attendance"
      search={search}
      summary="Average attendance per recorded service, by branch and service type. ! marks under 80% of services recorded."
      table={{ headers: ['Branch', ...MAIN_TYPES.map((t) => SERVICE_TYPE_LABEL[t]), 'Recorded'], rows: d.grid.map((r) => [scopeName(r.branchId), ...r.cells.map((c) => c.avg), r.cells.map((c) => `${c.completeness.recorded}/${c.completeness.scheduled}`).join(' · ')]) }}
      note="! = under 80% of these services were recorded: read with care."
    >
      <HeatGrid caption="Average attendance by branch and service" columns={MAIN_TYPES.map((t) => SERVICE_TYPE_LABEL[t])} rows={d.grid.map((r) => ({ label: scopeName(r.branchId), cells: r.cells.map((c) => ({ value: c.avg, warn: c.completeness.warn, title: c.completeness.label })) }))} />
    </ChartCard>
  );
}

function absenteeAttention(d: ReturnType<typeof useAttendance>, open: ReturnType<typeof usePeople>['open'], ctx: Ctx) {
  const missed = new Map(d.absentees.map((a) => [a.person, a.missed]));
  const recent = d.absentees.filter((a) => a.missed < 8);
  const lapsed = d.lapsed[3];
  return [
    {
      key: 'absent',
      title: 'members missed 2 to 7 Sundays in a row',
      detail: `Recently missing: the limit in Settings is ${ctx.settings.absentWorship} Sundays. Sundays with nothing recorded are skipped.`,
      count: recent.length,
      actions: [{ label: 'See people', onClick: () => open({ title: 'Recently missing members', people: recent.map((a) => a.person), kind: 'people', detail: (i) => `Missed ${missed.get(i)} Sundays, last seen ${fmtDay(d.absentees.find((a) => a.person === i)!.lastSeen)}` }) }, { label: 'Open absentees', to: '/attendance/absentees' }],
    },
    {
      key: 'lapsed',
      title: 'people have not come for 8 weeks',
      detail: 'They came in the 6 months before but not in the last 8 weeks.',
      count: lapsed.value,
      actions: [{ label: 'See people', onClick: () => open({ title: 'Not seen for 8 weeks', people: lapsed.people ?? [], kind: 'people' }) }],
    },
  ];
}

const SESSION_COLUMNS = [
  { key: 'date', label: 'Date', value: (s: ASession) => fmtDay(s.date) },
  { key: 'branch', label: 'Branch', value: (s: ASession) => scopeName(s.branchId) },
  { key: 'type', label: 'Service', value: (s: ASession) => SERVICE_TYPE_LABEL[s.type] },
  { key: 'mode', label: 'Recorded as', value: (s: ASession) => (!s.recorded ? 'Not recorded' : s.mode === 'headcount' ? 'Headcount' : 'By name') },
];

function SessionTable({ ctx, d }: { ctx: Ctx; d: ReturnType<typeof useAttendance> }) {
  return (
    <DetailTable
      title="Services"
      download={`services ${d.period.label}`}
      caption="Services in the period with their attendance"
      rows={d.sessions}
      columns={[
        ...SESSION_COLUMNS,
        { key: 'att', label: 'Attendance', numeric: true, value: (s) => (s.recorded ? attendanceOf(ctx, s) : null) },
        { key: 'ft', label: 'First time', numeric: true, value: (s) => (s.recorded && s.type === 'sunday' ? s.firstTimers : null) },
      ]}
    />
  );
}

/* ---------------- pages ---------------- */

export function AttendanceOverview({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useAttendance(ctx);
  const { open, modal } = usePeople(ctx);
  const avg = d.metric('attendance.avgSunday');
  const unique = d.metric('attendance.uniquePeople');
  return (
    <>
      <KeyMessage>{messageFor(avg, `Average Sunday attendance was ${avg.display}${changePhrase(avg)}. ${unique.state === 'ok' ? `${unique.display.replace(' people', '')} different people came at least once.` : ''}`)}</KeyMessage>
      <KpiRow search={search} results={['attendance.avgSunday', 'attendance.uniquePeople', 'attendance.visitsPerPerson', 'attendance.servicesRecorded'].map((k) => d.metric(k))} />
      <TrendCard ctx={ctx} d={d} search={search} />
      <ForecastCard ctx={ctx} search={search} measure="attendance" accent={colorAt(2)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <DecompositionCard d={d} search={search} />
        <FrequencyCard ctx={ctx} d={d} search={search} open={open} />
        <GridCard d={d} search={search} />
        <OverlapCard d={d} search={search} />
      </div>
      <InsightPanel ctx={ctx} page="attendance" onPeople={open} />
      <AttentionList items={absenteeAttention(d, open, ctx)} empty="No one needs attention for attendance in this period." />
      <SessionTable ctx={ctx} d={d} />
      {modal}
    </>
  );
}

export function AttendanceByService({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useAttendance(ctx);
  const method = useMemo(() => X.methodParts(ctx, d.period, d.branches, ctx.filters.service), [ctx, d.period, d.branches]);
  const total = method.parts.reduce((n, p) => n + p.value, 0);
  const rec = d.metric('attendance.servicesRecorded');
  const { open, modal } = usePeople(ctx);
  return (
    <>
      <KeyMessage>{rec.state === 'ok' || rec.state === 'too-few' ? `Attendance was recorded for ${rec.num} of ${rec.den} scheduled services${rec.completeness?.warn ? ': under 80%, so read these figures with care' : ''}.` : `Services recorded: ${rec.display}.`}</KeyMessage>
      <KpiRow search={search} results={['attendance.total', 'attendance.servicesRecorded', 'attendance.checkInRate', 'attendance.methodMix'].map((k) => d.metric(k))} />
      <TrendCard ctx={ctx} d={d} search={search} />
      <div className="grid gap-6 xl:grid-cols-2">
        <GridCard d={d} search={search} />
        <ChartCard
          accent={colorAt(6)}
          title="How attendance was recorded"
          unit="Attendances"
          period={d.period.label}
          metricKey="attendance.methodMix"
          tab="attendance"
          search={search}
          summary={method.parts.map((p) => `${p.label}: ${p.value}`).join('; ')}
          table={{ headers: ['Method', 'Attendances', 'Share'], rows: method.parts.map((p) => [p.label, p.value, total ? fmtPct(p.value / total) : '']) }}
          note={method.named ? `${fmtPct(method.late / method.named)} of people checked in by name arrived after the start.` : undefined}
        >
          <BarList items={method.parts.map((p) => ({ key: p.key, label: p.label, value: p.value, display: `${fmtCount(p.value)} (${total ? fmtPct(p.value / total) : '0%'})` }))} />
        </ChartCard>
      </div>
      <InsightPanel ctx={ctx} page="attendance" onPeople={open} />
      <SessionTable ctx={ctx} d={d} />
      {modal}
    </>
  );
}

export function AttendanceFrequency({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useAttendance(ctx);
  const { open, modal } = usePeople(ctx);
  const reg = d.metric('attendance.regular');
  return (
    <>
      <KeyMessage>{reg.state === 'ok' ? `${reg.display.replace(' people', '')} people came to at least half of the Sundays in the last 12 weeks.` : `Regular attenders: ${reg.display}.`}</KeyMessage>
      <KpiRow search={search} results={['attendance.regular', 'attendance.frequency', 'attendance.lapsed', 'attendance.overlap'].map((k) => d.metric(k))} />
      <FrequencyCard ctx={ctx} d={d} search={search} open={open} />
      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          accent={colorAt(7)}
          title="First time, returning, back and lapsed"
          unit="People"
          period={d.period.label}
          metricKey="attendance.lapsed"
          tab="attendance"
          search={search}
          summary={d.lapsed.map((p) => `${p.label}: ${p.value}`).join('; ')}
          table={{ headers: ['Group', 'People'], rows: d.lapsed.map((p) => [p.label, p.value]) }}
          note="Lapsed = came in the 6 months before, but not in the last 8 weeks of the period."
        >
          <BarList items={d.lapsed.map((p) => ({ key: p.key, label: p.label, value: p.value, onOpen: () => open({ title: p.label, people: p.people ?? [], kind: 'people' }) }))} />
        </ChartCard>
        <OverlapCard d={d} search={search} />
        <DecompositionCard d={d} search={search} />
      </div>
      <InsightPanel ctx={ctx} page="attendance" onPeople={open} />
      <AttentionList items={absenteeAttention(d, open, ctx)} empty="No one needs attention for attendance in this period." />
      {modal}
    </>
  );
}

export function AttendanceAbsentees({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useAttendance(ctx);
  const { open, modal } = usePeople(ctx);
  const parts = X.absenceParts(d.absentees);
  const allowed = new Set<BranchId>(ctx.viewer.names.people);
  const named = d.absentees.filter((a) => allowed.has(a.branchId));
  const abs = d.metric('attendance.absentees');
  return (
    <>
      <KeyMessage>{abs.state === 'ok' ? `${people(d.absentees.length)} missed at least ${ctx.settings.absentWorship} recorded Sundays in a row up to ${fmtDay(d.period.to)}${changePhrase(abs)}.` : `Consecutive absentees: ${abs.display}.`}</KeyMessage>
      <KpiRow search={search} results={['attendance.absentees', 'attendance.regular', 'attendance.lapsed', 'attendance.servicesRecorded'].map((k) => d.metric(k))} />
      <ChartCard
        accent={colorAt(8)}
        title="Members missing Sundays in a row"
        unit="Members"
        period={`Up to ${fmtDay(d.period.to)}`}
        metricKey="attendance.absentees"
        tab="attendance"
        search={search}
        summary={parts.map((p) => `${p.label}: ${p.value}`).join('; ')}
        table={{ headers: ['Sundays missed', 'Members'], rows: parts.map((p) => [p.label, p.value]) }}
        note="Only Sundays recorded by name count. A Sunday with nothing recorded is skipped, not counted as missed."
      >
        <BarList colors={[BRAND.amber, '#EA7A3B', BRAND.coral, '#A23B2C']} items={parts.map((p) => ({ key: p.key, label: p.label, value: p.value, onOpen: () => open({ title: `Missed ${p.label}`, people: p.people ?? [], kind: 'people' }) }))} />
      </ChartCard>
      <InsightPanel ctx={ctx} page="attendance" onPeople={open} />
      <AttentionList items={absenteeAttention(d, open, ctx)} empty="No one needs attention for attendance in this period." />
      <DetailTable
        title="Absentees"
        download={`absentees ${fmtDay(d.period.to)}`}
        caption="Members missing Sundays in a row"
        rows={named}
        empty={d.absentees.length ? 'The members missing are in branches whose records are not open to your role.' : 'No one has missed Sundays in a row.'}
        columns={[
          { key: 'name', label: 'Name', value: (a) => ctx.idx.ds.people[a.person].name },
          { key: 'branch', label: 'Branch', value: (a) => scopeName(a.branchId) },
          { key: 'missed', label: 'Sundays missed', numeric: true, value: (a) => a.missed },
          { key: 'last', label: 'Last seen', value: (a) => fmtDay(a.lastSeen) },
          { key: 'since', label: 'Days since', numeric: true, value: (a) => Math.round((Date.parse(`${ctx.idx.ds.today}T12:00:00Z`) - Date.parse(`${a.lastSeen}T12:00:00Z`)) / 86400000) },
        ]}
      />
      {named.length < d.absentees.length && named.length > 0 && <p className="text-[12.5px] text-[#5C636B]">{fmtCount(d.absentees.length - named.length)} more are in branches whose records are not open to your role.</p>}
      {modal}
    </>
  );
}
