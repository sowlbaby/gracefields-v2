import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { scopeName } from '../../settings/branches';
import { computeMetric, Ctx, MetricResult } from '../../analytics/service';
import * as X from '../../analytics/explore';
import * as Y from '../../analytics/explore4';
import * as Z from '../../analytics/explore5';
import { fmtCount } from '../../analytics/rules';
import { fmtDay } from '../../analytics/time';
import { AttentionItem, AttentionList, ChartCard, DetailTable, KeyMessage, KpiRow } from '../../components/analytics/AnalyticsCharts';
import { colorAt } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { usePageCtx, usePeople } from './pageKit';

type Open = ReturnType<typeof usePeople>['open'];
const short = (d: string) => d.replace(/ \(.*\)/, '');

function status(r: MetricResult): { label: string; tone: 'good' | 'bad' | 'none' } {
  if (r.state === 'no-access') return { label: 'Not open to your role', tone: 'none' };
  if (r.state !== 'ok') return { label: r.display, tone: 'none' };
  if (!r.target) return { label: 'No target set', tone: 'none' };
  return r.target.met ? { label: 'Meets target', tone: 'good' } : { label: 'Below target', tone: 'bad' };
}

function useQuality(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    const checks = Z.QUALITY_CHECKS.map((c) => ({ ...c, r: computeMetric(c.metric, ctx) }));
    const byBranch = branches.map((b) => ({ b, cells: Z.QUALITY_CHECKS.map((c) => computeMetric(c.metric, ctx, { branch: b })) }));
    const unrecorded = Z.unrecordedServices(ctx, period, branches);
    const noOwner = Z.visitorsWithoutOwner(ctx, period, branches);
    const notContacted = X.notContacted(ctx, branches);
    const gaps = Y.profileRows(ctx, period, branches).filter((r) => r.gaps.length);
    const pairs = Y.duplicatePairs(ctx, branches);
    const reports = Z.reportRows(ctx, period, branches).filter((r) => r.missing || r.late);
    // Inactive users are named only for viewers who may see the users measure.
    const idle = checks.find((c) => c.key === 'users')!.r.state === 'ok' ? Z.activeUserRows(ctx).filter((u) => !u.active) : [];
    return { ...pc, checks, byBranch, unrecorded, noOwner, notContacted, gaps, pairs, reports, idle };
  }, [ctx, pc, period, branches]);
}

type QData = ReturnType<typeof useQuality>;

function qualityAttention(ctx: Ctx, d: QData, open: Open): AttentionItem[] {
  const names = new Set(ctx.viewer.names.people);
  const vnames = new Set(ctx.viewer.names.visitors);
  return [
    { key: 'services', title: 'services were held without attendance recorded', detail: `Owner: attendance team. Newest: ${d.unrecorded.slice(0, 3).map((s) => `${scopeName(s.branchId)} ${fmtDay(s.date)}`).join(', ') || 'none'}.`, count: d.unrecorded.length, actions: [{ label: 'Open attendance', to: '/attendance' }] },
    { key: 'contacted', title: 'visitors are waiting for contact after 72 hours', detail: 'Owner: follow up team.', count: d.notContacted.length, actions: [{ label: 'See people', onClick: () => open({ title: 'Not contacted after 72 hours', people: d.notContacted.filter((v) => vnames.has(v.branchId)).map((v) => v.person), kind: 'visitors' }) }, { label: 'Open follow up tasks', to: '/visitors/tasks' }] },
    { key: 'owners', title: 'visitors have no owner', detail: 'Owner: follow up coordinator.', count: d.noOwner.length, actions: [{ label: 'See people', onClick: () => open({ title: 'Visitors without an owner', people: d.noOwner.filter((v) => vnames.has(v.branchId)).map((v) => v.person), kind: 'visitors' }) }] },
    { key: 'profiles', title: 'member records are missing something', detail: 'Owner: branch administrator. Phone, date of birth, locality or marital status.', count: d.gaps.length, actions: [{ label: 'See people', onClick: () => open({ title: 'Records with gaps', people: d.gaps.filter((g) => names.has(g.branch)).map((g) => g.person), kind: 'people', detail: (i) => `Missing: ${d.gaps.find((g) => g.person === i)!.gaps.join(', ').toLowerCase()}` }) }] },
    { key: 'duplicates', title: 'possible duplicate pairs to review', detail: 'Owner: Head of Administration.', count: d.pairs.length, actions: [{ label: 'Open duplicates', to: '/people/duplicates' }] },
    { key: 'users', title: 'users with a role have not signed in this week', detail: `Owner: Head of Administration. ${d.idle.slice(0, 4).map((u) => `${u.name} (last ${u.lastActive ? fmtDay(u.lastActive) : 'never'})`).join(', ')}${d.idle.length > 4 ? ' and others' : ''}`, count: d.idle.length, actions: [{ label: 'Open users', to: '/settings/users' }] },
    { key: 'reports', title: 'branches were late or missing with a weekly finance report', detail: `Owner: branch treasurer. ${d.reports.map((r) => scopeName(r.ledgerId as never)).join(', ')}`, count: d.reports.length, actions: [{ label: 'Open weekly reports', to: '/finance/reports' }] },
  ];
}

export function DataQuality({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useQuality(ctx);
  const { open, modal } = usePeople(ctx);
  const below = d.checks.filter((c) => status(c.r).tone === 'bad');
  const kpis = ['people.completeProfiles', 'attendance.servicesRecorded', 'visitors.contacted72h', 'visitors.withOwner'];
  return (
    <>
      <KpiRow search={search} results={kpis.map((k) => d.metric(k))} />
      <KeyMessage>
        {below.length ? `${below.length} of ${d.checks.length} data checks are below their target: ${below.map((c) => c.label.toLowerCase()).join(', ')}.` : 'Every data check that can be measured meets its target.'} All targets are proposed until the church approves them in Settings &gt; Targets.
      </KeyMessage>
      <ChartCard
        accent={colorAt(0)}
        title="Data checks against their proposed targets"
        unit="Each check, its target, who owns it and what to fix"
        period={d.period.label}
        metricKey="people.completeProfiles"
        tab="summary"
        search={search}
        summary={d.checks.map((c) => `${c.label}: ${c.r.display}`).join('; ')}
        table={{ headers: ['Check', 'Now', 'Target', 'Status', 'Owner', 'What to fix'], rows: d.checks.map((c) => [c.label, c.r.display, c.r.target ? `${c.r.target.display}${c.r.target.proposed ? ' (Proposed)' : ''}` : '', status(c.r).label, c.owner, c.fix]) }}
      >
        <ul className="divide-y divide-[#EEF0F4]">
          {d.checks.map((c) => {
            const st = status(c.r);
            return (
              <li key={c.key} data-check={c.key} className="grid gap-2 py-3 sm:grid-cols-[1.4fr_0.8fr_1fr_1.6fr] sm:items-center">
                <div>
                  <p className="text-[14px] font-bold text-[#1B2A4E]">{c.label}</p>
                  <p className="text-[12px] text-[#5C636B]">Owner: {c.owner}</p>
                </div>
                <p className="text-[18px] font-extrabold tabular-nums text-[#1B2A4E]">{c.r.state === 'ok' ? short(c.r.display) : <span className="text-[13px] font-semibold text-[#5C636B]">{c.r.display}</span>}</p>
                <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <span className={`rounded-full px-2 py-0.5 font-bold ${st.tone === 'good' ? 'bg-[#E6F4EA] text-[#2F7D4F]' : st.tone === 'bad' ? 'bg-[#FDECEA] text-[#A23B2C]' : 'bg-[#ECEEF2] text-[#363F48]'}`}>{st.label}</span>
                  {c.r.target && <span className="text-[#5C636B]">Target {c.r.target.display}</span>}
                  {c.r.target?.proposed && <span className="rounded-full bg-[#FFF3E0] px-2 py-0.5 font-bold text-[#945B12]">Proposed</span>}
                </div>
                <p className="text-[12.5px] text-[#363F48]">
                  {c.fix}{' '}
                  <Link to={c.link} className="font-bold text-[#2B4373] hover:underline">Open</Link>
                </p>
              </li>
            );
          })}
        </ul>
      </ChartCard>
      <ChartCard
        accent={colorAt(1)}
        title="Data checks by branch"
        unit="Each branch against the same targets"
        period={d.period.label}
        metricKey="attendance.servicesRecorded"
        tab="summary"
        search={search}
        summary="Each data check for each branch."
        table={{ headers: ['Branch', ...Z.QUALITY_CHECKS.map((c) => c.label)], rows: d.byBranch.map((r) => [scopeName(r.b), ...r.cells.map((x) => x.display)]) }}
        note="Shown to find where help is needed, not to rank branches. Assigned users active weekly is church-wide only."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-separate border-spacing-1 text-[12.5px]">
            <caption className="sr-only">Data checks by branch</caption>
            <thead>
              <tr>
                <th scope="col" className="px-2 py-1 text-left font-bold text-[#5C636B]">Branch</th>
                {Z.QUALITY_CHECKS.slice(0, 6).map((c) => <th key={c.key} scope="col" className="px-2 py-1 text-left font-bold text-[#5C636B]">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {d.byBranch.map((r) => (
                <tr key={r.b}>
                  <th scope="row" className="whitespace-nowrap px-2 py-1.5 text-left font-semibold text-[#1B2A4E]">{scopeName(r.b)}</th>
                  {r.cells.slice(0, 6).map((x, k) => {
                    const st = status(x);
                    return <td key={k} className={`rounded-[8px] px-2 py-1.5 font-bold tabular-nums ${st.tone === 'good' ? 'bg-[#E6F4EA] text-[#2F7D4F]' : st.tone === 'bad' ? 'bg-[#FDECEA] text-[#A23B2C]' : 'bg-[#F4F6FA] text-[#5C636B]'}`}>{x.state === 'ok' ? short(x.display) : x.display}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
      <InsightPanel ctx={ctx} page="quality" onPeople={open} />
      <AttentionList items={qualityAttention(ctx, d, open)} empty="No data needs fixing right now." />
      <DetailTable
        title="Services without attendance"
        download={`services without attendance ${d.period.label}`}
        caption="Services held without attendance recorded"
        rows={d.unrecorded}
        empty="Every service in the period has attendance recorded."
        columns={[
          { key: 'date', label: 'Date', value: (s) => fmtDay(s.date) },
          { key: 'branch', label: 'Branch', value: (s) => scopeName(s.branchId) },
          { key: 'type', label: 'Service', value: (s) => (s.type === 'sunday' ? 'Sunday service' : s.type === 'midweek' ? 'Midweek service' : s.type === 'bible-study' ? 'Bible study' : 'Special service') },
        ]}
      />
      <p className="text-[12px] text-[#5C636B]">{fmtCount(d.gaps.length)} member records have gaps; {fmtCount(d.pairs.length)} possible duplicate pairs at the match strength in Settings.</p>
      {modal}
    </>
  );
}
