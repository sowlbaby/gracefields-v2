import { SoonChip } from '../../components/settings/settingsUi';
import { CarePageDef, CareTabDef } from '../../care/menu';
import { CCard } from './careUi';
import { RequestDetailPage, RequestListPage, TodayPage } from './PrayerPages';
import { JournalPage } from './JournalPages';
import { ConcernDetailPage, ConcernListPage } from './SafeguardingPages';
import { CaseListPage, CaseWorkspace, NewCasePage } from './CasePages';
import { VisitsPage } from './VisitPages';
import { NewWelfarePage, WelfareDetailPage, WelfareListPage } from './WelfarePages';
import { PrayerListPage, SpecialTuesdayPage } from './SpecialPages';
import { RecordRequestsPage, ReportsPage, TeamOverviewPage, TestimoniesPage } from './TeamPages';

/** What each page will hold, in one line. */
const SOON: Record<string, string> = {
  'my-care/today': 'The people who need you today, what is new to you, and what is coming up.',
  'my-care/requests': 'Prayer requests you care for, with the next step for each.',
  'my-care/cases': 'Cases where you are the lead or a support carer.',
  'my-care/visits': 'Visits you are going on, with a safety check.',
  'prayer/all': 'Every request you may see, as a list or a board by status.',
  'prayer/unassigned': 'Requests waiting for an owner.',
  'prayer/special': 'This month’s special requests, ready for the last Tuesday.',
  'prayer/list': 'Lists for GEM, All Night Prayer or a service, with Prayer mode.',
  'prayer/answered': 'Answered prayers, and testimonies people agreed to share.',
  'cases/open': 'Open cases with their lead carer and next step.',
  'cases/new': 'Start a case: counselling, hospital, bereavement, family or welfare.',
  'cases/closed': 'Closed cases, read only.',
  'visits/calendar': 'Planned visits by day.',
  'visits/hospital': 'Hospital visits.',
  'visits/home': 'Home visits, with a second person suggested.',
  'visits/bereavement': 'Bereavement visits and reminders for the year.',
  'welfare/requests': 'Welfare requests and their next step.',
  'welfare/approvals': 'Requests waiting for your approval.',
  'welfare/paid': 'Paid and received help. Names are never published.',
  'safeguarding/concerns': 'Safety concerns sent to you. Kept apart from care.',
  'journal/entries': 'Your private notes and reminders. Only you can see them.',
  'journal/pray-today': 'People you chose to pray for today.',
  'reports/overview': 'Counts only. Figures under 5 are hidden.',
};

export function CarePage({ tab, page, detail, detailKind }: { tab: CareTabDef; page: CarePageDef; detail?: string; detailKind?: string }) {
  const id = `${tab.id}/${page.id}`;
  if (detail) {
    if (detailKind === 'concern') return <ConcernDetailPage refId={detail} />;
    if (detailKind === 'case') return <CaseWorkspace refId={detail} />;
    if (detailKind === 'help') return <WelfareDetailPage refId={detail} />;
    return <RequestDetailPage refId={detail} />;
  }
  if (id === 'my-care/cases') return <CaseListPage variant="mine" />;
  if (id === 'my-care/visits') return <VisitsPage variant="mine" />;
  if (id === 'cases/open') return <CaseListPage variant="open" />;
  if (id === 'cases/new') return <NewCasePage />;
  if (id === 'cases/closed') return <CaseListPage variant="closed" />;
  if (id === 'visits/calendar') return <VisitsPage variant="calendar" />;
  if (id === 'visits/hospital') return <VisitsPage variant="Hospital" />;
  if (id === 'visits/home') return <VisitsPage variant="Home" />;
  if (id === 'visits/bereavement') return <VisitsPage variant="Bereavement" />;
  if (id === 'welfare/requests') return <WelfareListPage variant="requests" />;
  if (id === 'welfare/new') return <NewWelfarePage />;
  if (id === 'welfare/approvals') return <WelfareListPage variant="approvals" />;
  if (id === 'welfare/paid') return <WelfareListPage variant="paid" />;
  if (id === 'safeguarding/concerns') return <ConcernListPage />;
  if (id === 'my-care/today') return <TodayPage />;
  if (id === 'my-care/requests') return <RequestListPage variant="mine" />;
  if (id === 'prayer/all') return <RequestListPage variant="all" />;
  if (id === 'prayer/unassigned') return <RequestListPage variant="unassigned" />;
  if (id === 'prayer/answered') return <RequestListPage variant="answered" />;
  if (id === 'prayer/special') return <SpecialTuesdayPage />;
  if (id === 'prayer/list') return <PrayerListPage />;
  if (id === 'my-care/team') return <TeamOverviewPage />;
  if (id === 'prayer/testimonies') return <TestimoniesPage />;
  if (id === 'testimonies/approved') return <TestimoniesPage media />;
  if (id === 'records/requests') return <RecordRequestsPage />;
  if (id === 'reports/overview') return <ReportsPage />;
  if (id === 'journal/entries') return <JournalPage />;
  if (id === 'journal/pray-today') return <JournalPage prayToday />;
  return (
    <CCard data-care-page={id}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[18px] font-bold text-[#1B2A4E]">{page.label}</h1>
        {!page.built && <SoonChip />}
      </div>
      <p className="mt-2 text-[14px] text-[#5C636B]">{SOON[id] ?? ''}</p>
      {tab.id === 'journal' && <p className="mt-4 text-[13px] font-bold text-[#1B2A4E]">Only you can see this. Safety concerns must be reported in Safeguarding.</p>}
    </CCard>
  );
}
