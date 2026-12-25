import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CircleCheck, CircleAlert, CircleDashed, HandCoins, HandHeart, HeartHandshake, Megaphone, Sprout, ThumbsUp, TriangleAlert, Users } from 'lucide-react';
import { GoalId } from '../../analytics/service';
import { BRANCH_LEDGERS } from '../../data/financeData';
import { scopeName } from '../../settings/branches';
import { Ctx, goodNewsAndConcerns, NewsItem, scorecard, ScoreRow } from '../../analytics/service';
import * as X from '../../analytics/explore';
import { addDays, fmtDay } from '../../analytics/time';
import { fmtCount } from '../../analytics/rules';
import { AttentionItem, AttentionList, CardBoundary, ChartCard, KeyMessage, KpiRow, TimeChart } from '../../components/analytics/AnalyticsCharts';
import { colorAt, BRAND } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { changePhrase, findingTitle, messageFor, usePageCtx, usePeople } from './pageKit';

function useSummary(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    // Attendance over 12 months, whatever the period, with special days marked.
    const yearFrom = addDays(period.to, -364);
    const sundays = X.attendanceSeries(ctx, branches, yearFrom, period.to, 'sunday');
    const rows = scorecard(ctx, period);
    const news = goodNewsAndConcerns(ctx);
    return { ...pc, sundays, yearFrom, rows, news };
  }, [ctx, pc, period, branches]);
}

type SData = ReturnType<typeof useSummary>;

/* ---------------- scorecard ---------------- */

const GOAL_STYLE: Record<GoalId, { color: string; tint: string; icon: typeof Users }> = {
  reach: { color: '#4F7BD9', tint: '#E8EEFA', icon: Megaphone },
  connect: { color: '#2E9C8F', tint: '#E3F5F2', icon: Users },
  grow: { color: '#7FA51F', tint: '#F1F8E0', icon: Sprout },
  serve: { color: '#F0A23B', tint: '#FFF3E0', icon: HandHeart },
  give: { color: '#8B5FBF', tint: '#F1EAFA', icon: HandCoins },
  care: { color: '#E5534B', tint: '#FDECEA', icon: HeartHandshake },
};

const MetIcon = ({ met }: { met: boolean | null }) =>
  met === null ? (
    <span className="inline-flex items-center gap-1 text-[#5C636B]"><CircleDashed className="h-4 w-4" aria-hidden="true" />Cannot judge yet</span>
  ) : met ? (
    <span className="inline-flex items-center gap-1 font-bold text-[#2F7D4F]"><CircleCheck className="h-4 w-4" aria-hidden="true" />On target</span>
  ) : (
    <span className="inline-flex items-center gap-1 font-bold text-[#A23B2C]"><CircleAlert className="h-4 w-4" aria-hidden="true" />Below target</span>
  );

function Scorecard({ rows, search, period }: { rows: ScoreRow[]; search: string; period: string }) {
  return (
    <ChartCard
      accent={colorAt(0)}
      title={`${rows.filter((r) => r.met).length} of ${rows.filter((r) => r.met !== null).length} goals that can be judged are on target`}
      unit="One row per goal, each against its own target"
      period={period}
      metricKey="summary.scorecard"
      tab="summary"
      search={search}
      summary={rows.map((r) => `${r.label}: ${r.display}, target ${r.target || 'none'}`).join('; ')}
      table={{ headers: ['Goal', 'Measure', 'Result', 'Target', 'Status', 'Direction', 'Completeness'], rows: rows.map((r) => [r.label, r.measure, r.display, r.target, r.met === null ? 'Cannot judge yet' : r.met ? 'On target' : 'Below target', r.direction, r.completeness]) }}
      note="There is no single church health score. Goal targets are proposed until the church approves them in Settings > Targets."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-[13px]">
          <caption className="sr-only">Goal scorecard</caption>
          <thead>
            <tr className="bg-[#E8EEFA]">
              {['Goal', 'Result', 'Target', 'Status', 'Direction', 'Data'].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-bold text-[#1B2A4E] first:rounded-l-[10px] last:rounded-r-[10px]">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.goal} data-goal={r.goal} className="border-b border-[#EEF0F4] last:border-0 align-top">
                <th scope="row" className="px-3 py-2.5">
                  <span className="flex items-start gap-2.5">
                    {(() => {
                      const g = GOAL_STYLE[r.goal];
                      const Icon = g.icon;
                      return (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]" style={{ backgroundColor: g.tint, color: g.color }} aria-hidden="true">
                          <Icon className="h-4 w-4" />
                        </span>
                      );
                    })()}
                    <span>
                      <span className="block font-bold" style={{ color: GOAL_STYLE[r.goal].color === '#F0A23B' ? '#7A4A0C' : '#1B2A4E' }}>{r.label}</span>
                      <span className="block text-[12px] font-medium text-[#5C636B]">{r.measure}</span>
                    </span>
                  </span>
                </th>
                <td className="px-3 py-2.5 font-semibold tabular-nums text-[#1B2A4E]">
                  {r.display}
                  {r.note && <span className="block text-[11.5px] font-normal text-[#5C636B]">{r.note}</span>}
                </td>
                <td className="px-3 py-2.5 text-[#363F48]">{r.target || '–'}</td>
                <td className="px-3 py-2.5"><MetIcon met={r.met} /></td>
                <td className="px-3 py-2.5 text-[#363F48]">{r.direction || '–'}</td>
                <td className="px-3 py-2.5 text-[12px] text-[#5C636B]">{r.completeness || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartCard>
  );
}

/* ---------------- good news, concerns and decisions ---------------- */

function NewsList({ title, items, good, empty }: { title: string; items: NewsItem[]; good: boolean; empty: string }) {
  const Icon = good ? ThumbsUp : TriangleAlert;
  return (
    <CardBoundary title={title}>
      <section className="rounded-2xl border border-[#D3D8E0] bg-white p-6" style={{ borderTop: `4px solid ${good ? '#3BA776' : '#E5534B'}` }} aria-label={title}>
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#1B2A4E]">
          <Icon className={`h-5 w-5 ${good ? 'text-[#2F7D4F]' : 'text-[#A23B2C]'}`} aria-hidden="true" />
          {title}
        </h2>
        {items.length ? (
          <ol className="mt-3 space-y-2.5">
            {items.map((n, k) => (
              <li key={n.key} className={`flex gap-2.5 rounded-[12px] px-3 py-2.5 text-[13.5px] text-[#363F48] ${good ? 'bg-[#E6F4EA]' : 'bg-[#FDECEA]'}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold text-white ${good ? 'bg-[#2F7D4F]' : 'bg-[#A23B2C]'}`}>{k + 1}</span>
                <span>{n.text}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-[13.5px] text-[#5C636B]">{empty}</p>
        )}
      </section>
    </CardBoundary>
  );
}

interface Decision {
  key: string;
  text: string;
  to: string;
}

function decisionsFor(ctx: Ctx): Decision[] {
  if (!ctx.finance || !ctx.viewer.tabs.finance) return [];
  const mine = new Set<string>(ctx.viewer.branches);
  const ledgers = BRANCH_LEDGERS.filter((l) => mine.has(l.id));
  const ids = new Set<string>(ledgers.map((l) => l.id));
  const out: Decision[] = [];
  const toCheck = ctx.finance.reports.filter((r) => ids.has(r.ledgerId) && r.status === 'Submitted');
  const toApprove = ctx.finance.reports.filter((r) => ids.has(r.ledgerId) && r.status === 'Checked');
  const pending = ctx.finance.entries.filter((e) => ids.has(e.ledgerId) && e.status === 'Pending approval');
  if (toCheck.length) out.push({ key: 'check', text: `${fmtCount(toCheck.length)} weekly finance ${toCheck.length === 1 ? 'report is' : 'reports are'} waiting to be checked (${[...new Set(toCheck.map((r) => ledgers.find((l) => l.id === r.ledgerId)!.name))].join(', ')}).`, to: '/finance/reports' });
  if (toApprove.length) out.push({ key: 'approve', text: `${fmtCount(toApprove.length)} weekly finance ${toApprove.length === 1 ? 'report is' : 'reports are'} checked and waiting for approval.`, to: '/finance/reports' });
  if (pending.length) out.push({ key: 'entries', text: `${fmtCount(pending.length)} finance ${pending.length === 1 ? 'entry is' : 'entries are'} waiting for approval.`, to: '/finance' });
  return out;
}

function Decisions({ ctx }: { ctx: Ctx }) {
  const list = decisionsFor(ctx);
  return (
    <CardBoundary title="Decisions waiting for you">
      <section className="rounded-2xl border border-[#D3D8E0] bg-white p-6" aria-labelledby="decisions">
        <h2 id="decisions" className="text-[16px] font-bold text-[#1B2A4E]">Decisions waiting for you</h2>
        {list.length ? (
          <ul className="mt-3 space-y-2">
            {list.map((d) => (
              <li key={d.key} className="flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-[#363F48]">
                <span>{d.text}</span>
                <Link to={d.to} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline">
                  Open <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[13.5px] text-[#5C636B]">Nothing is waiting for you.</p>
        )}
      </section>
    </CardBoundary>
  );
}

function NewsBlock({ d }: { d: SData }) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <NewsList title="Good news" good items={d.news.good} empty={d.news.quiet ? 'No significant change compared with the previous period.' : 'No significant good news this period.'} />
      <NewsList title="Concerns" good={false} items={d.news.concerns} empty={d.news.quiet ? 'No significant change compared with the previous period.' : 'No significant concerns this period.'} />
    </div>
  );
}

function YearCard({ d, search }: { d: SData; search: string }) {
  const avg = d.metric('attendance.avgSunday');
  return (
    <ChartCard
      accent={colorAt(1)}
      title={findingTitle('Average Sunday attendance', avg, 'Sunday attendance over 12 months')}
      unit="People at Sunday services, all selected branches"
      period={`${fmtDay(d.yearFrom)} to ${fmtDay(d.period.to)}`}
      metricKey="attendance.avgSunday"
      tab="attendance"
      search={search}
      summary={`Sunday attendance each week for 12 months. ${d.sundays.filter((p) => p.missing.length).length} Sundays had a branch with nothing recorded.`}
      table={{ headers: ['Sunday', 'Attendance', 'Not recorded at'], rows: d.sundays.map((p) => [fmtDay(p.date), p.value, p.missing.map(scopeName).join(', ')]) }}
    >
      <TimeChart unit="people" series={[{ key: 'sun', label: 'Sunday attendance', color: '#1B2A4E', points: d.sundays }]} height={300} />
    </ChartCard>
  );
}

function summaryAttention(ctx: Ctx, d: SData, open: ReturnType<typeof usePeople>['open']): AttentionItem[] {
  const items: AttentionItem[] = [];
  if (ctx.viewer.tabs.attendance) {
    const recent = X.absentees(ctx, d.period, d.branches).filter((a) => a.missed < 8);
    items.push({ key: 'absent', title: 'members missed 2 to 7 Sundays in a row', detail: 'Recently missing: a call now may help.', count: recent.length, actions: [{ label: 'See people', onClick: () => open({ title: 'Recently missing members', people: recent.map((a) => a.person), kind: 'people' }) }, { label: 'Attendance', to: '/analytics/attendance/absentees' }] });
  }
  if (ctx.viewer.tabs.visitors) {
    const nc = X.notContacted(ctx, d.branches);
    items.push({ key: 'visitors', title: 'visitors not contacted after 72 hours', detail: 'First visit in the last 4 weeks.', count: nc.length, actions: [{ label: 'See people', onClick: () => open({ title: 'Not contacted after 72 hours', people: nc.map((v) => v.person), kind: 'visitors' }) }, { label: 'Follow up', to: '/analytics/visitors/follow-up' }] });
  }
  return items;
}

/* ---------------- pages ---------------- */

export function SummaryOverview({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useSummary(ctx);
  const { open, modal } = usePeople(ctx);
  const avg = d.metric('attendance.avgSunday');
  const ft = d.metric('visitors.firstTime');
  const net = d.metric('finance.net');
  return (
    <>
      <KeyMessage>{messageFor(avg, `Average Sunday attendance was ${avg.display}${changePhrase(avg)}${ft.state === 'ok' ? `, and ${ft.display} came for the first time` : ''}.`)}</KeyMessage>
      <KpiRow search={search} results={['attendance.avgSunday', 'people.active', 'visitors.secondVisit', 'visitors.contacted72h'].map((k) => d.metric(k))} />
      {net.state === 'ok' && (
        <p data-net-income className="-mt-2 text-[13px] text-[#363F48]">
          Net income for the period: <strong className="tabular-nums">{net.display}</strong>
          {net.compare?.changeDisplay ? ` (${net.compare.changeDisplay} compared with ${net.compare.label})` : ''}. Totals only.
        </p>
      )}
      <YearCard d={d} search={search} />
      <Scorecard rows={d.rows} search={search} period={d.period.label} />
      <NewsBlock d={d} />
      <Decisions ctx={ctx} />
      <InsightPanel ctx={ctx} page="summary" onPeople={open} />
      <AttentionList items={summaryAttention(ctx, d, open)} empty="No one needs attention right now." />
      {modal}
    </>
  );
}

export function SummaryScorecard({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useSummary(ctx);
  const sc = d.metric('summary.scorecard');
  return (
    <>
      <KeyMessage>{sc.state === 'ok' ? `${sc.display} for ${d.period.label}.${sc.note ? ` ${sc.note}` : ''}` : `Scorecard: ${sc.display}.`}</KeyMessage>
      <Scorecard rows={d.rows} search={search} period={d.period.label} />
    </>
  );
}

export function SummaryNews({ ctx }: { ctx: Ctx; search: string }) {
  const d = useSummary(ctx);
  const changePct = ctx.settings.targets['insights.changePct'] ?? 10;
  const minPeople = ctx.settings.targets['insights.minPeople'] ?? 20;
  return (
    <>
      <KeyMessage>
        {d.news.quiet ? 'No significant change compared with the previous period.' : `${d.news.good.length} pieces of good news and ${d.news.concerns.length} concerns compared with the previous period.`}
      </KeyMessage>
      <p className="text-[13px] text-[#5C636B]">
        Only changes of at least {changePct}% that affect at least {minPeople} people are shown. Both limits are in Settings &gt; Targets.
      </p>
      <NewsBlock d={d} />
      <Decisions ctx={ctx} />
    </>
  );
}
