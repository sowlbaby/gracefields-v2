import { ComponentType, useEffect, useMemo } from 'react';
import { SummaryNews, SummaryOverview, SummaryScorecard } from './SummaryPages';
import { AttendanceAbsentees, AttendanceByService, AttendanceFrequency, AttendanceOverview } from './AttendancePages';
import { VisitorsFollowUp, VisitorsFunnel, VisitorsOverview, VisitorsStages } from './VisitorsPages';
import { PeopleGrowth, PeopleOverview, PeopleProfiles, PeopleRetention, PeopleStatus } from './PeoplePages';
import { GroupsCoverage, GroupsGroups, GroupsOverview, GroupsServing } from './GroupsPages';
import { ServicesEvents, ServicesOverview, ServicesSchedules } from './ServicesPages';
import { FinanceControls, FinanceExpenses, FinanceGivers, FinanceIncome, FinanceOverview } from './FinancePages';
import { CareOverview } from './CarePages';
import { BranchesBranch, BranchesComparison } from './BranchesPages';
import { DataQuality } from './QualityPages';
import { MeetingActions, ReportsLibrary, ReportView, SubmissionView, SubmittedList } from './ReportsPages';
import { MeetingMode } from './MeetingMode';
import { CreatedReports, ReportBuilder, SavedReportView, Schedules } from './BuilderPages';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import { ErrorState, LoadingCards } from '../../components/ui';
import { SCard, SoonChip } from '../../components/settings/settingsUi';
import { CompareLine, CompletenessLabel, MetricValue, UpdatedAt } from '../../components/analytics/AnalyticsUi';
import { AnalyticsPageDef, AnalyticsTabDef } from '../../analytics/menu';
import { isReleased, metricsFor, MetricDef } from '../../analytics/registry';
import { computeMetric, Ctx, MetricResult, pageCompleteness } from '../../analytics/service';
import { resolvePeriod } from '../../analytics/filters';
import { fmtDay } from '../../analytics/time';

/** Pages that are built, by `tab/page`. */
const BUILT: Record<string, ComponentType<{ ctx: Ctx; search: string }>> = {
  'summary/overview': SummaryOverview,
  'summary/scorecard': SummaryScorecard,
  'summary/news': SummaryNews,
  'attendance/overview': AttendanceOverview,
  'attendance/services': AttendanceByService,
  'attendance/frequency': AttendanceFrequency,
  'attendance/absentees': AttendanceAbsentees,
  'visitors/overview': VisitorsOverview,
  'visitors/funnel': VisitorsFunnel,
  'visitors/follow-up': VisitorsFollowUp,
  'visitors/stages': VisitorsStages,
  'people/overview': PeopleOverview,
  'people/growth': PeopleGrowth,
  'people/status': PeopleStatus,
  'people/retention': PeopleRetention,
  'people/profiles': PeopleProfiles,
  'groups/overview': GroupsOverview,
  'groups/groups': GroupsGroups,
  'groups/serving': GroupsServing,
  'groups/coverage': GroupsCoverage,
  'services/overview': ServicesOverview,
  'services/schedules': ServicesSchedules,
  'services/events': ServicesEvents,
  'summary/data-quality': DataQuality,
  'finance/overview': FinanceOverview,
  'finance/income': FinanceIncome,
  'finance/expenses': FinanceExpenses,
  'finance/givers': FinanceGivers,
  'finance/controls': FinanceControls,
  'care/overview': CareOverview,
  'branches/overview': BranchesComparison,
  'branches/branch': BranchesBranch,
};

interface PageProps {
  tab: AnalyticsTabDef;
  page: AnalyticsPageDef;
  item?: string | null;
  ctx: Ctx | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  search: string;
}

/** Period, completeness and "Updated at" on every analytics page. */
function PageHeader({ title, ctx, tab }: { title: string; ctx: Ctx | null; tab: AnalyticsTabDef }) {
  const Icon = tab.icon;
  const period = ctx ? resolvePeriod(ctx.filters) : null;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#2B4373] to-[#2E9C8F] text-white shadow-sm" aria-hidden="true">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
        <h1 className="text-[20px] font-bold text-[#1B2A4E]">{title}</h1>
        {period && (
          <p className="mt-0.5 text-[13px] font-semibold text-[#2B4373]">
            {fmtDay(period.from)} to {fmtDay(period.to)}
            {period.soFar ? ' (so far)' : ''}
          </p>
        )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {ctx && <CompletenessLabel c={pageCompleteness(ctx)} />}
        <UpdatedAt />
      </div>
    </div>
  );
}

function NotYet({ tab, page, search }: { tab: AnalyticsTabDef; page: AnalyticsPageDef; search: string }) {
  return (
    <SCard>
      <div className="flex items-start gap-3">
        <Clock className="mt-0.5 h-5 w-5 text-[#5C636B]" aria-hidden="true" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-bold text-[#1B2A4E]">{page.label}</h2>
            <SoonChip />
          </div>
          <p className="mt-1 text-[14px] text-[#5C636B]">Not available yet. The figures this page will use are listed, with their current values, under Definitions.</p>
          <Link to={`/analytics/${tab.id}/definitions${search}`} className="mt-3 inline-flex items-center gap-1 text-[13px] font-bold text-[#2B4373] hover:underline">
            Open {tab.label} definitions
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </SCard>
  );
}

/* ---------------- definitions ---------------- */

const UNIT_TEXT: Record<string, string> = { count: 'Number', percent: 'Percentage', ghs: 'Ghana cedis', ratio: 'Ratio', days: 'Days', hours: 'Hours' };
const GOOD_TEXT = { up: 'Higher is better', down: 'Lower is better', neutral: 'Neither: read with context' };

function DefinitionRow({ def, r, focused }: { def: MetricDef; r: MetricResult | null; focused: boolean }) {
  return (
    <article id={`metric-${def.key}`} data-metric={def.key} tabIndex={-1} className={`scroll-mt-6 rounded-2xl border bg-white p-5 focus:outline-none ${focused ? 'border-[#A6CE39] ring-2 ring-[#A6CE39]/40' : 'border-[#D3D8E0]'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-[#1B2A4E]">{def.name}</h3>
          <p className="mt-1 max-w-[70ch] text-[13.5px] text-[#363F48]">{def.definition}</p>
        </div>
        <div className="text-right">
          <p className="text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">Now</p>
          <p className="text-[18px] font-bold text-[#1B2A4E] tabular-nums" data-metric-value>
            {r ? <MetricValue r={r} /> : <span className="text-[#5C636B]">Not available yet</span>}
          </p>
        </div>
      </div>
      {r && (r.compare || r.note || r.target) && (
        <div className="mt-2 space-y-1">
          <CompareLine r={r} />
          {r.target && <p className="text-[12.5px] text-[#5C636B]">Target {r.target.display}{r.target.proposed ? ' (proposed)' : ''}{r.target.met !== null ? ` · ${r.target.met ? 'Met' : 'Not met yet'}` : ''}</p>}
          {r.note && <p className="text-[12.5px] text-[#5C636B]">{r.note}</p>}
        </div>
      )}
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
        <div><dt className="font-bold text-[#5C636B]">Formula</dt><dd className="text-[#363F48]">{def.formula}</dd></div>
        <div><dt className="font-bold text-[#5C636B]">Shown as</dt><dd className="text-[#363F48]">{UNIT_TEXT[def.unit] ?? def.unit} · {GOOD_TEXT[def.good]}</dd></div>
        <div><dt className="font-bold text-[#5C636B]">Comes from</dt><dd className="text-[#363F48]">{def.source}</dd></div>
        <div><dt className="font-bold text-[#5C636B]">Needs at least</dt><dd className="text-[#363F48]">{def.minData}</dd></div>
        <div><dt className="font-bold text-[#5C636B]">Who can see it</dt><dd className="text-[#363F48]">{def.visibleTo}</dd></div>
        <div><dt className="font-bold text-[#5C636B]">Owner</dt><dd className="text-[#363F48]">{def.owner}</dd></div>
      </dl>
    </article>
  );
}

function DefinitionsPage({ tab, ctx }: { tab: AnalyticsTabDef; ctx: Ctx }) {
  const location = useLocation();
  const focus = new URLSearchParams(location.search).get('focus');
  const defs = metricsFor(tab.id);
  const results = useMemo(() => new Map(defs.filter(isReleased).map((d) => [d.key, computeMetric(d.key, ctx)])), [defs, ctx]);
  const released = defs.filter(isReleased);
  const later = defs.filter((d) => !isReleased(d));

  useEffect(() => {
    if (!focus) return;
    const el = document.getElementById(`metric-${focus}`);
    el?.scrollIntoView({ block: 'start' });
    el?.focus({ preventScroll: true });
  }, [focus]);

  if (!defs.length) return <SCard><p className="text-[14px] text-[#5C636B]">No figures are defined for this category yet.</p></SCard>;
  return (
    <div className="space-y-4">
      <p className="text-[13.5px] text-[#5C636B]">Every figure in Analytics, on the dashboard and in reports comes from one of these definitions. Values follow the filters above.</p>
      {released.map((d) => <DefinitionRow key={d.key} def={d} r={results.get(d.key) ?? null} focused={focus === d.key} />)}
      {later.length > 0 && (
        <>
          <h2 className="pt-2 text-[15px] font-bold text-[#1B2A4E]">Coming later</h2>
          {later.map((d) => <DefinitionRow key={d.key} def={d} r={null} focused={focus === d.key} />)}
        </>
      )}
    </div>
  );
}

export function AnalyticsPage({ tab, page, item, ctx, loading, error, retry, search }: PageProps) {
  if (tab.id === 'reports') {
    return (
      <>
        {page.id !== 'open' && page.id !== 'meeting' && page.id !== 'custom' && !(page.id === 'submitted' && item) && <PageHeader title={page.label} ctx={null} tab={tab} />}
        {error ? (
          <ErrorState message={error} onRetry={retry} />
        ) : !page.built ? (
          <NotYet tab={tab} page={page} search={search} />
        ) : loading || !ctx ? (
          <LoadingCards count={2} />
        ) : page.id === 'open' ? (
          <ReportView ctx={ctx} id={item ?? ''} search={search} />
        ) : page.id === 'meeting' ? (
          <MeetingMode ctx={ctx} id={item ?? ''} search={search} />
        ) : page.id === 'submitted' ? (
          item ? <SubmissionView ctx={ctx} id={item} search={search} /> : <SubmittedList ctx={ctx} />
        ) : page.id === 'actions' ? (
          <MeetingActions ctx={ctx} />
        ) : page.id === 'created' ? (
          <CreatedReports ctx={ctx} />
        ) : page.id === 'builder' ? (
          <ReportBuilder key={item ?? 'new'} ctx={ctx} id={item ?? undefined} search={search} />
        ) : page.id === 'custom' ? (
          <SavedReportView ctx={ctx} id={item ?? ''} />
        ) : page.id === 'scheduled' ? (
          <Schedules ctx={ctx} search={search} />
        ) : (
          <ReportsLibrary ctx={ctx} pageId={page.id} search={search} />
        )}
      </>
    );
  }
  return (
    <>
      <PageHeader title={page.label} ctx={ctx} tab={tab} />
      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : loading || !ctx ? (
        <LoadingCards count={3} />
      ) : page.id === 'definitions' ? (
        <DefinitionsPage tab={tab} ctx={ctx} />
      ) : page.built && BUILT[`${tab.id}/${page.id}`] ? (
        (() => {
          const Page = BUILT[`${tab.id}/${page.id}`];
          return <Page ctx={ctx} search={search} />;
        })()
      ) : (
        <NotYet tab={tab} page={page} search={search} />
      )}
    </>
  );
}
