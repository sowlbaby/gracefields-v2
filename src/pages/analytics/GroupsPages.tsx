import { useMemo } from 'react';
import { scopeName } from '../../settings/branches';
import { Ctx } from '../../analytics/service';
import * as Y from '../../analytics/explore4';
import { fmtCount, fmtPct, fmtRatio } from '../../analytics/rules';
import { fmtDay } from '../../analytics/time';
import { AttentionItem, AttentionList, BarList, ChartCard, DetailTable, KeyMessage, KpiRow, ScatterPlot } from '../../components/analytics/AnalyticsCharts';
import { BRAND, colorAt } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { usePageCtx, usePeople } from './pageKit';

type Open = ReturnType<typeof usePeople>['open'];

function useGroups(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    const stats = Y.groupStats(ctx, period, branches);
    const quiet = Y.quietGroups(ctx, period, branches);
    const vacant = Y.vacancyRows(ctx, branches);
    const serving = Y.servingSummary(ctx, period, branches);
    const overload = Y.overloadPeople(ctx, period, branches);
    const load = Y.loadParts(ctx, period, branches);
    const coverage = Y.coverageRows(ctx, period, branches);
    const teams = Y.teamParts(ctx, period, branches);
    return { ...pc, stats, quiet, vacant, serving, overload, load, coverage, teams };
  }, [ctx, pc, period, branches]);
}

type GData = ReturnType<typeof useGroups>;

const KIND_LABEL = { Homecell: 'Homecells', Department: 'Departments', Prayer: 'Prayer groups' } as const;

function groupAttention(d: GData, open: Open): AttentionItem[] {
  const quietLeaders = d.quiet.flatMap((s) => s.group.leaders);
  return [
    { key: 'quiet', title: 'groups have not met in 4 weeks', detail: d.quiet.slice(0, 3).map((s) => s.group.name).join(', ') + (d.quiet.length > 3 ? ' and others.' : '.'), count: d.quiet.length, actions: [{ label: 'See leaders', onClick: () => open({ title: 'Leaders of groups not meeting', people: quietLeaders, kind: 'people' }) }, { label: 'Open groups', to: '/groups' }] },
    { key: 'overload', title: 'people served 4 or more times in one month', detail: 'They may be carrying too much. Share their duties with newer servers.', count: d.overload.length, actions: [{ label: 'See people', onClick: () => open({ title: 'Serving 4 or more times a month', people: d.overload.map((o) => o.person), kind: 'people', detail: (i) => `Busiest month: ${d.overload.find((o) => o.person === i)!.most} duties` }) }] },
    { key: 'vacant', title: 'leader positions are empty', detail: `In ${fmtCount(d.vacant.length)} groups.`, count: d.vacant.reduce((n, r) => n + r.missing.length, 0), actions: [{ label: 'Open groups', to: '/groups' }] },
  ];
}

function SizeVsAttendanceCard({ d, search, accent }: { d: GData; search: string; accent: string }) {
  const pts = d.stats.filter((s) => s.rate !== null).map((s) => ({ x: s.group.members.length, y: s.rate!, label: `${s.group.name} (${scopeName(s.group.branchId)})`, group: KIND_LABEL[s.group.kind] }));
  const small = pts.filter((p) => p.x <= 12);
  const large = pts.filter((p) => p.x > 12);
  const avg = (xs: typeof pts) => (xs.length ? xs.reduce((n, p) => n + p.y, 0) / xs.length : 0);
  const title = small.length && large.length ? `Groups of 12 or fewer attend at ${fmtPct(avg(small))}; larger groups at ${fmtPct(avg(large))}` : 'Group size against attendance';
  return (
    <ChartCard
      accent={accent}
      title={title}
      unit="Members (across) and share who attended meetings (up)"
      period={d.period.label}
      metricKey="groups.attendance"
      tab="groups"
      search={search}
      summary={title}
      table={{ headers: ['Group', 'Kind', 'Members', 'Attendance'], rows: pts.map((p) => [p.label, p.group, p.x, fmtPct(p.y)]) }}
      note="Each dot is one group that met in the period."
    >
      <ScatterPlot points={pts} xLabel="Members" yLabel="Attendance" yPercent />
    </ChartCard>
  );
}

function KindCard({ d, search, accent }: { d: GData; search: string; accent: string }) {
  const kinds = (['Homecell', 'Department', 'Prayer'] as const).map((k) => {
    const mine = d.stats.filter((s) => s.group.kind === k && s.expected);
    const p = mine.reduce((n, s) => n + s.present, 0);
    const e = mine.reduce((n, s) => n + s.expected, 0);
    return { key: k, label: KIND_LABEL[k], value: e ? p / e : 0, groups: d.stats.filter((s) => s.group.kind === k).length };
  }).filter((k) => k.groups);
  return (
    <ChartCard
      accent={accent}
      title="Meeting attendance by kind of group"
      unit="Share of expected members who attended"
      period={d.period.label}
      metricKey="groups.attendance"
      tab="groups"
      search={search}
      summary={kinds.map((k) => `${k.label}: ${fmtPct(k.value)}`).join('; ')}
      table={{ headers: ['Kind', 'Groups', 'Attendance'], rows: kinds.map((k) => [k.label, k.groups, fmtPct(k.value)]) }}
    >
      <BarList max={1} items={kinds.map((k) => ({ key: k.key, label: k.label, value: k.value, display: fmtPct(k.value), sub: `${k.groups} groups` }))} />
    </ChartCard>
  );
}

function LoadCard({ d, search, open, accent }: { d: GData; search: string; open: Open; accent: string }) {
  const all = d.load.reduce((n, p) => n + p.value, 0);
  const heavy = d.load.find((p) => p.key === '4+')!;
  return (
    <ChartCard
      accent={accent}
      title={all ? `${fmtPct(heavy.value / all)} of those serving did 4 or more duties in one month` : 'Serving load'}
      unit="People, by duties in their busiest month"
      period={d.period.label}
      metricKey="groups.overload"
      tab="groups"
      search={search}
      summary={d.load.map((p) => `${p.label}: ${p.value}`).join('; ')}
      table={{ headers: ['Busiest month', 'People'], rows: d.load.map((p) => [p.label, p.value]) }}
    >
      <BarList colors={['#3BA776', BRAND.lime, BRAND.amber, BRAND.coral]} items={d.load.map((p) => ({ key: p.key, label: p.label, value: p.value, onOpen: () => open({ title: `Serving ${p.label}`, people: p.people ?? [], kind: 'people' }) }))} />
    </ChartCard>
  );
}

function DutyOutcomeCard({ d, search, accent }: { d: GData; search: string; accent: string }) {
  const s = d.serving;
  const parts = [
    { key: 'served', label: 'Served', value: s.filled },
    { key: 'missed', label: 'Did not turn up', value: s.missed },
    { key: 'unfilled', label: 'Nobody on the roster', value: s.unfilled },
    { key: 'declined', label: 'Declined (passed on)', value: s.declined },
  ];
  return (
    <ChartCard
      accent={accent}
      title={s.slots ? `${fmtPct(s.filled / s.slots)} of duties were served` : 'Duties'}
      unit="Duties on Sunday rosters"
      period={d.period.label}
      metricKey="groups.serving"
      tab="groups"
      search={search}
      summary={parts.map((p) => `${p.label}: ${p.value}`).join('; ')}
      table={{ headers: ['Outcome', 'Duties'], rows: parts.map((p) => [p.label, p.value]) }}
      note="A declined duty is passed to someone else or left with nobody, so it is counted apart from the duties."
    >
      <BarList colors={['#3BA776', BRAND.amber, BRAND.coral, BRAND.sky]} items={parts} />
    </ChartCard>
  );
}

function TeamCard({ d, search, accent }: { d: GData; search: string; accent: string }) {
  const worst = d.teams[0];
  return (
    <ChartCard
      accent={accent}
      title={worst ? `${worst.team} has the most empty duties (${fmtPct(1 - worst.filled / worst.slots)} with nobody)` : 'Rosters by team'}
      unit="Share of duties with someone on the roster"
      period={d.period.label}
      metricKey="services.rosterFilled"
      tab="groups"
      search={search}
      summary={d.teams.map((t) => `${t.team}: ${fmtPct(t.filled / t.slots)}`).join('; ')}
      table={{ headers: ['Team', 'Duties', 'Filled', 'Did not turn up'], rows: d.teams.map((t) => [t.team, t.slots, fmtPct(t.filled / t.slots), t.missed]) }}
    >
      <BarList max={1} items={d.teams.map((t) => ({ key: t.team, label: t.team, value: t.filled / t.slots, display: fmtPct(t.filled / t.slots) }))} colors={d.teams.map((t) => (t.filled / t.slots < 0.95 ? BRAND.amber : '#3BA776'))} />
    </ChartCard>
  );
}

function CoverageCard({ d, search, open, accent, limit }: { d: GData; search: string; open: Open; accent: string; limit?: number }) {
  const rows = d.coverage.filter((r) => r.members >= 10);
  const shown = limit ? rows.slice(0, limit) : rows;
  const low = rows.filter((r) => r.inCell / r.members < 0.4);
  return (
    <ChartCard
      accent={accent}
      title={low.length ? `${low.length} localit${low.length === 1 ? 'y has' : 'ies have'} fewer than 4 in 10 members in a Homecell` : 'Every locality has good Homecell coverage'}
      unit="Share of members living there who are in a Homecell"
      period={`On ${fmtDay(d.period.to)}`}
      metricKey="groups.coverage"
      tab="groups"
      search={search}
      summary={rows.map((r) => `${r.locality}: ${fmtPct(r.inCell / r.members)}`).join('; ')}
      table={{ headers: ['Locality', 'Branch', 'Members', 'In a Homecell', 'Homecells there'], rows: rows.map((r) => [r.locality, scopeName(r.branchId), r.members, fmtPct(r.inCell / r.members), r.cells]) }}
      note={`Localities with fewer than 10 members are left out.${limit && rows.length > limit ? ` Showing the ${limit} with the lowest coverage.` : ''}`}
    >
      <BarList max={1} items={shown.map((r) => ({ key: `${r.branchId}-${r.locality}`, label: r.locality, value: r.inCell / r.members, display: fmtPct(r.inCell / r.members), sub: `${scopeName(r.branchId)} · ${r.members} members · ${r.cells} Homecell${r.cells === 1 ? '' : 's'}` }))} colors={shown.map((r) => (r.inCell / r.members < 0.4 ? BRAND.coral : r.inCell / r.members < 0.6 ? BRAND.amber : '#3BA776'))} />
      <span className="sr-only">{open.length}</span>
    </ChartCard>
  );
}

function GroupTable({ d }: { d: GData }) {
  return (
    <DetailTable<Y.GroupStat>
      title="Groups"
      download={`groups ${d.period.label}`}
      caption="Groups with members, meetings and attendance"
      rows={[...d.stats].sort((a, b) => (a.rate ?? -1) - (b.rate ?? -1))}
      empty="No groups in view."
      columns={[
        { key: 'name', label: 'Group', value: (s) => s.group.name },
        { key: 'kind', label: 'Kind', value: (s) => s.group.kind },
        { key: 'branch', label: 'Branch', value: (s) => scopeName(s.group.branchId) },
        { key: 'members', label: 'Members', numeric: true, value: (s) => s.group.members.length },
        { key: 'meetings', label: 'Meetings', numeric: true, value: (s) => s.meetings },
        { key: 'rate', label: 'Attendance', numeric: true, value: (s) => (s.rate === null ? 'No meetings' : fmtPct(s.rate)) },
        { key: 'last', label: 'Last met', value: (s) => (s.lastMeeting ? fmtDay(s.lastMeeting) : 'Never') },
        { key: 'leaders', label: 'Leaders', numeric: true, value: (s) => s.group.leaders.length },
      ]}
    />
  );
}

/* ---------------- pages ---------------- */

export function GroupsOverview({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useGroups(ctx);
  const { open, modal } = usePeople(ctx);
  const inGroup = d.metric('groups.membersInGroup');
  const att = d.metric('groups.attendance');
  return (
    <>
      <KpiRow search={search} results={['groups.membersInGroup', 'groups.attendance', 'people.serving', 'groups.inactive'].map((k) => d.metric(k))} />
      <KeyMessage>
        {inGroup.state === 'ok' ? `${inGroup.display.replace(/ \(.*\)/, '')} of members are in a group` : 'Group membership is not available'}
        {att.state === 'ok' ? `, and groups met with ${att.display.replace(/ \(.*\)/, '')} of their members present.` : '.'} {d.quiet.length ? `${fmtCount(d.quiet.length)} groups have not met in 4 weeks.` : 'Every group met in the last 4 weeks.'}
      </KeyMessage>
      <SizeVsAttendanceCard d={d} search={search} accent={colorAt(0)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <KindCard d={d} search={search} accent={colorAt(1)} />
        <LoadCard d={d} search={search} open={open} accent={colorAt(2)} />
        <CoverageCard d={d} search={search} open={open} accent={colorAt(3)} limit={8} />
        <DutyOutcomeCard d={d} search={search} accent={colorAt(4)} />
      </div>
      <InsightPanel ctx={ctx} page="groups" onPeople={open} />
      <AttentionList items={groupAttention(d, open)} empty="No groups need attention right now." />
      <GroupTable d={d} />
      {modal}
    </>
  );
}

export function GroupsGroups({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useGroups(ctx);
  const { open, modal } = usePeople(ctx);
  const pl = d.metric('groups.perLeader');
  return (
    <>
      <KpiRow search={search} results={['groups.attendance', 'groups.inactive', 'groups.perLeader', 'groups.vacancies'].map((k) => d.metric(k))} />
      <KeyMessage>
        {fmtCount(d.stats.length)} groups in view{pl.state === 'ok' ? `, about ${pl.display} per leader` : ''}. {d.quiet.length ? `${fmtCount(d.quiet.length)} have not met in 4 weeks` : 'All met in the last 4 weeks'} and {fmtCount(d.vacant.length)} are missing a leader.
      </KeyMessage>
      <SizeVsAttendanceCard d={d} search={search} accent={colorAt(0)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <KindCard d={d} search={search} accent={colorAt(1)} />
        <ChartCard
          accent={colorAt(5)}
          title={`${fmtCount(d.vacant.reduce((n, r) => n + r.missing.length, 0))} leader positions are empty`}
          unit="Empty positions by kind of group"
          period="Today"
          metricKey="groups.vacancies"
          tab="groups"
          search={search}
          summary="Empty leader positions by kind of group."
          table={{ headers: ['Group', 'Branch', 'Missing'], rows: d.vacant.map((r) => [r.group.name, scopeName(r.group.branchId), r.missing.join(', ')]) }}
          note="Homecells and departments need a leader and an assistant; prayer groups need a leader."
        >
          <BarList items={(['Homecell', 'Department', 'Prayer'] as const).map((k) => ({ key: k, label: KIND_LABEL[k], value: d.vacant.filter((r) => r.group.kind === k).reduce((n, r) => n + r.missing.length, 0) }))} />
        </ChartCard>
      </div>
      <InsightPanel ctx={ctx} page="groups" onPeople={open} />
      <AttentionList items={[groupAttention(d, open)[0], groupAttention(d, open)[2]]} empty="No groups need attention right now." />
      <GroupTable d={d} />
      {modal}
    </>
  );
}

export function GroupsServing({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useGroups(ctx);
  const { open, modal } = usePeople(ctx);
  const sv = d.metric('people.serving');
  const s = d.serving;
  return (
    <>
      <KpiRow search={search} results={['people.serving', 'groups.serving', 'groups.overload', 'services.rosterFilled'].map((k) => d.metric(k))} />
      <KeyMessage>
        {sv.state === 'ok' ? `${sv.display.replace(/ \(.*\)/, '')} of members served on a Sunday roster` : 'Serving is not recorded'}, {fmtCount(s.newServers.length)} for the first time. {d.overload.length ? `${fmtCount(d.overload.length)} people served 4 or more times in a month.` : ''}
      </KeyMessage>
      <LoadCard d={d} search={search} open={open} accent={colorAt(0)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <DutyOutcomeCard d={d} search={search} accent={colorAt(1)} />
        <TeamCard d={d} search={search} accent={colorAt(2)} />
      </div>
      <InsightPanel ctx={ctx} page="groups" onPeople={open} />
      <AttentionList
        items={[
          groupAttention(d, open)[1],
          { key: 'new', title: 'people served for the first time', detail: 'Thank them and pair them with an experienced server.', count: s.newServers.length, actions: [{ label: 'See people', onClick: () => open({ title: 'First time serving', people: s.newServers, kind: 'people' }) }] },
        ]}
        empty="No one needs attention right now."
      />
      <DetailTable
        title="Most frequent servers"
        download={`servers ${d.period.label}`}
        caption="People serving 4 or more times in one month"
        rows={[...d.overload].sort((a, b) => b.most - a.most)}
        empty="Nobody served 4 or more times in one month."
        columns={[
          { key: 'name', label: 'Name', value: (o) => ctx.idx.ds.people[o.person].name },
          { key: 'most', label: 'Duties in busiest month', numeric: true, value: (o) => o.most },
        ]}
      />
      {modal}
    </>
  );
}

export function GroupsCoverage({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useGroups(ctx);
  const { open, modal } = usePeople(ctx);
  const cv = d.metric('groups.coverage');
  const rows = d.coverage.filter((r) => r.members >= 10);
  const noCell = rows.filter((r) => r.cells === 0);
  return (
    <>
      <KpiRow search={search} results={['groups.coverage', 'groups.membersInGroup', 'people.notInGroup', 'groups.perLeader'].map((k) => d.metric(k))} />
      <KeyMessage>
        {cv.state === 'ok' ? `${cv.display.replace(/ \(.*\)/, '')} of members are in a Homecell.` : `Homecell coverage: ${cv.display}.`} {noCell.length ? `${noCell.length} localit${noCell.length === 1 ? 'y has' : 'ies have'} no Homecell at all: ${noCell.slice(0, 3).map((r) => r.locality).join(', ')}.` : ''}
      </KeyMessage>
      <CoverageCard d={d} search={search} open={open} accent={colorAt(0)} />
      <InsightPanel ctx={ctx} page="groups" onPeople={open} />
      <DetailTable<Y.LocalityCoverage>
        title="Localities"
        download="homecell coverage"
        caption="Homecell coverage by locality"
        rows={d.coverage}
        columns={[
          { key: 'loc', label: 'Locality', value: (r) => r.locality },
          { key: 'branch', label: 'Branch', value: (r) => scopeName(r.branchId) },
          { key: 'members', label: 'Members', numeric: true, value: (r) => r.members },
          { key: 'in', label: 'In a Homecell', numeric: true, value: (r) => r.inCell },
          { key: 'share', label: 'Coverage', numeric: true, value: (r) => fmtPct(r.inCell / r.members) },
          { key: 'cells', label: 'Homecells', numeric: true, value: (r) => r.cells },
          { key: 'per', label: 'Members per Homecell', numeric: true, value: (r) => (r.cells ? fmtRatio(r.members / r.cells) : 'None') },
        ]}
      />
      {modal}
    </>
  );
}
