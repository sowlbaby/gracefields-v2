/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CareSettingsBridge } from './care/CareSettingsBridge';
import { Suspense } from 'react';
import { lazyPage } from './pageLoaders';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShellFor } from './components/member/ShellFor';
import { UpdateBanner } from './components/member/UpdateBanner';
import { AuthRoleProvider } from './context/AuthRoleContext';
import { PeopleProvider } from './context/PeopleContext';
import { VisitorsProvider } from './context/VisitorsContext';
import { AttendanceProvider } from './context/AttendanceContext';
import { AttendanceOpsProvider } from './context/AttendanceOpsContext';
import { GroupsProvider } from './context/GroupsContext';
import { FinanceProvider } from './context/FinanceContext';
import { FinanceGate } from './components/finance/FinanceGate';
import { ServicesProvider } from './context/ServicesContext';
import { EventRegProvider } from './context/EventRegContext';
import { SettingsProvider } from './context/SettingsContext';
import { AdminProvider } from './context/AdminContext';
import { FeatureGate } from './components/settings/FeatureGate';

/** Shown for a moment while a page downloads the first time. */
function PageLoading() {
  return <div className="flex min-h-dvh items-center justify-center bg-p-page" role="status" aria-live="polite"><span className="h-10 w-10 animate-spin rounded-full border-4 border-p-line border-t-p-navy" /><span className="sr-only">Loading</span></div>;
}

// Pages load when first opened, so the phone app does not download the desktop screens.
const ServicesHomePage = lazyPage(() => import('./pages/ServicesHomePage'));
const ServicesCalendarPage = lazyPage(() => import('./pages/ServicesCalendarPage'));
const ServiceTypesPage = lazyPage(() => import('./pages/ServiceTypesPage'));
const ServiceTypeWizardPage = lazyPage(() => import('./pages/ServiceTypeWizardPage'));
const RosterPlannerPage = lazyPage(() => import('./pages/RosterPlannerPage'));
const MyDutiesPage = lazyPage(() => import('./pages/MyDutiesPage'));
const ApprovalsCentrePage = lazyPage(() => import('./pages/ApprovalsCentrePage'));
const ServicesPlanningPage = lazyPage(() => import('./pages/ServicesPlanningPage'));
const EventsListPage = lazyPage(() => import('./pages/EventsListPage'));
const EventWizardPage = lazyPage(() => import('./pages/EventWizardPage'));
const EventFormBuilderPage = lazyPage(() => import('./pages/EventFormBuilderPage'));
const EventDashboardPage = lazyPage(() => import('./pages/EventDashboardPage'));
const EventRegisterPage = lazyPage(() => import('./pages/EventRegisterPage'));
const ServiceInstancePage = lazyPage(() => import('./pages/ServiceInstancePage'));
const SettingsOverviewPage = lazyPage(() => import('./pages/settings/SettingsOverviewPage'));
const SettingsRegistryPage = lazyPage(() => import('./pages/settings/SettingsRegistryPage'));
const BranchWorkspacePage = lazyPage(() => import('./pages/settings/BranchWorkspacePage'));
const BranchesPage = lazyPage(() => import('./pages/settings/BranchesPage'));
const TemplatesPage = lazyPage(() => import('./pages/settings/TemplatesPage'));
const FeaturesPage = lazyPage(() => import('./pages/settings/FeaturesPage'));
const RolesPage = lazyPage(() => import('./pages/settings/RolesPage'));
const UsersPage = lazyPage(() => import('./pages/settings/UsersPage'));
const PositionsPage = lazyPage(() => import('./pages/settings/PositionsPage'));
const ApprovalsPage = lazyPage(() => import('./pages/settings/ApprovalsPage'));
const PwaPreviewPage = lazyPage(() => import('./pages/pwa/PwaPreviewPage').then((m) => ({ default: m.PwaPreviewPage })));
const WelcomePage = lazyPage(() => import('./pages/member/WelcomePage').then((m) => ({ default: m.WelcomePage })));
const SignInPage = lazyPage(() => import('./pages/member/SignInPage').then((m) => ({ default: m.SignInPage })));
const SetupPage = lazyPage(() => import('./pages/member/SetupPage').then((m) => ({ default: m.SetupPage })));
const AssimilationPage = lazyPage(() => import('./pages/AssimilationPage').then((m) => ({ default: m.AssimilationPage })));
const AttendancePage = lazyPage(() => import('./pages/AttendancePage').then((m) => ({ default: m.AttendancePage })));
const ServiceAttendancePage = lazyPage(() => import('./pages/ServiceAttendancePage').then((m) => ({ default: m.ServiceAttendancePage })));
const HelloPage = lazyPage(() => import('./akwaaba/HelloPage').then((m) => ({ default: m.HelloPage })));
const SelfCheckInPage = lazyPage(() => import('./pages/SelfCheckInPage').then((m) => ({ default: m.SelfCheckInPage })));
const ServiceQrDisplayPage = lazyPage(() => import('./pages/ServiceQrDisplayPage').then((m) => ({ default: m.ServiceQrDisplayPage })));
const UsherDeskPage = lazyPage(() => import('./pages/UsherDeskPage').then((m) => ({ default: m.UsherDeskPage })));
const RollCallPage = lazyPage(() => import('./pages/RollCallPage').then((m) => ({ default: m.RollCallPage })));
const HeadcountPage = lazyPage(() => import('./pages/HeadcountPage').then((m) => ({ default: m.HeadcountPage })));
const AbsenteesPage = lazyPage(() => import('./pages/AbsenteesPage').then((m) => ({ default: m.AbsenteesPage })));
const CorrectionsPage = lazyPage(() => import('./pages/CorrectionsPage').then((m) => ({ default: m.CorrectionsPage })));
const GroupDetailPage = lazyPage(() => import('./pages/GroupDetailPage').then((m) => ({ default: m.GroupDetailPage })));
const GroupsPhasePage = lazyPage(() => import('./pages/GroupsPhasePage').then((m) => ({ default: m.GroupsPhasePage })));
const GroupWizardPage = lazyPage(() => import('./pages/GroupWizardPage').then((m) => ({ default: m.GroupWizardPage })));
const GroupsReportsPage = lazyPage(() => import('./pages/GroupsReportsPage').then((m) => ({ default: m.GroupsReportsPage })));
const JoinRequestsPage = lazyPage(() => import('./pages/JoinRequestsPage').then((m) => ({ default: m.JoinRequestsPage })));
const SkillsPage = lazyPage(() => import('./pages/SkillsPage').then((m) => ({ default: m.SkillsPage })));
const HomecellsPage = lazyPage(() => import('./pages/HomecellsPage').then((m) => ({ default: m.HomecellsPage })));
const LeaderViewPage = lazyPage(() => import('./pages/LeaderViewPage').then((m) => ({ default: m.LeaderViewPage })));
const ImportAttendancePage = lazyPage(() => import('./pages/ImportAttendancePage').then((m) => ({ default: m.ImportAttendancePage })));
const AttendanceReportsPage = lazyPage(() => import('./pages/AttendanceReportsPage').then((m) => ({ default: m.AttendanceReportsPage })));
const ChildrenCheckInPage = lazyPage(() => import('./pages/ChildrenCheckInPage').then((m) => ({ default: m.ChildrenCheckInPage })));
const ChildrenPage = lazyPage(() => import('./pages/ChildrenPage').then((m) => ({ default: m.ChildrenPage })));
const CommunicationLayout = lazyPage(() => import('./pages/communication/CommunicationLayout').then((m) => ({ default: m.CommunicationLayout })));
const FinancePage = lazyPage(() => import('./pages/FinancePage').then((m) => ({ default: m.FinancePage })));
const CollectionsPage = lazyPage(() => import('./pages/CollectionsPage').then((m) => ({ default: m.CollectionsPage })));
const CollectionSheetPage = lazyPage(() => import('./pages/CollectionSheetPage').then((m) => ({ default: m.CollectionSheetPage })));
const BulkTithePage = lazyPage(() => import('./pages/BulkTithePage').then((m) => ({ default: m.BulkTithePage })));
const MonthlyReportPage = lazyPage(() => import('./pages/MonthlyReportPage').then((m) => ({ default: m.MonthlyReportPage })));
const PeriodsPage = lazyPage(() => import('./pages/PeriodsPage').then((m) => ({ default: m.PeriodsPage })));
const ReportsLibraryPage = lazyPage(() => import('./pages/ReportsLibraryPage').then((m) => ({ default: m.ReportsLibraryPage })));
const RemittancesPage = lazyPage(() => import('./pages/RemittancesPage').then((m) => ({ default: m.RemittancesPage })));
const ReportsInboxPage = lazyPage(() => import('./pages/ReportsInboxPage').then((m) => ({ default: m.ReportsInboxPage })));
const ReversalsPage = lazyPage(() => import('./pages/ReversalsPage').then((m) => ({ default: m.ReversalsPage })));
const TransfersPage = lazyPage(() => import('./pages/TransfersPage').then((m) => ({ default: m.TransfersPage })));
const WeeklyReportPage = lazyPage(() => import('./pages/WeeklyReportPage').then((m) => ({ default: m.WeeklyReportPage })));
const FinanceLedgerPage = lazyPage(() => import('./pages/FinanceLedgerPage').then((m) => ({ default: m.FinanceLedgerPage })));
const PledgesPage = lazyPage(() => import('./pages/PledgesPage').then((m) => ({ default: m.PledgesPage })));
const BibleLibraryPage = lazyPage(() => import('./pages/word/BibleLibraryPage').then((m) => ({ default: m.BibleLibraryPage })));
const WordLayout = lazyPage(() => import('./pages/word/WordLayout').then((m) => ({ default: m.WordLayout })));
const WordCalendarTab = lazyPage(() => import('./pages/word/WordCalendarTab').then((m) => ({ default: m.WordCalendarTab })));
const DevotionalsTab = lazyPage(() => import('./pages/word/DevotionalsTab').then((m) => ({ default: m.DevotionalsTab })));
const MemoryVersesTab = lazyPage(() => import('./pages/word/MemoryVersesTab').then((m) => ({ default: m.MemoryVersesTab })));
const QuestionsTab = lazyPage(() => import('./pages/word/QuestionsTab').then((m) => ({ default: m.QuestionsTab })));
const InsightsTab = lazyPage(() => import('./pages/word/InsightsTab').then((m) => ({ default: m.InsightsTab })));
const ReadingPlansTab = lazyPage(() => import('./pages/word/ReadingPlansTab').then((m) => ({ default: m.ReadingPlansTab })));
const RequisitionsPage = lazyPage(() => import('./pages/RequisitionsPage').then((m) => ({ default: m.RequisitionsPage })));
const ReconcilePage = lazyPage(() => import('./pages/ReconcilePage').then((m) => ({ default: m.ReconcilePage })));
const ReceiptsPage = lazyPage(() => import('./pages/ReceiptsPage').then((m) => ({ default: m.ReceiptsPage })));
const GivingAccountsPage = lazyPage(() => import('./pages/GivingAccountsPage').then((m) => ({ default: m.GivingAccountsPage })));
const MemberGivingPage = lazyPage(() => import('./pages/memberGiving/MemberGivingPage').then((m) => ({ default: m.MemberGivingPage })));
const BudgetsPage = lazyPage(() => import('./pages/BudgetsPage').then((m) => ({ default: m.BudgetsPage })));
const ProjectsPage = lazyPage(() => import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const FollowUpTasksPage = lazyPage(() => import('./pages/FollowUpTasksPage').then((m) => ({ default: m.FollowUpTasksPage })));
const GroupsPage = lazyPage(() => import('./pages/GroupsPage').then((m) => ({ default: m.GroupsPage })));
const DuplicatesMergePage = lazyPage(() => import('./pages/DuplicatesMergePage').then((m) => ({ default: m.DuplicatesMergePage })));
const HomecellHandOffPage = lazyPage(() => import('./pages/HomecellHandOffPage').then((m) => ({ default: m.HomecellHandOffPage })));
const HouseholdsPage = lazyPage(() => import('./pages/HouseholdsPage').then((m) => ({ default: m.HouseholdsPage })));
const ImportPeoplePage = lazyPage(() => import('./pages/ImportPeoplePage').then((m) => ({ default: m.ImportPeoplePage })));
const LeadershipDashboardPage = lazyPage(() => import('./pages/LeadershipDashboardPage').then((m) => ({ default: m.LeadershipDashboardPage })));
const LoginPage = lazyPage(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const HelpNowPage = lazyPage(() => import('./pages/care/HelpNowPage').then((m) => ({ default: m.HelpNowPage })));
const MemberProfilePage = lazyPage(() => import('./pages/MemberProfilePage').then((m) => ({ default: m.MemberProfilePage })));
const OutreachBoardPage = lazyPage(() => import('./pages/OutreachBoardPage').then((m) => ({ default: m.OutreachBoardPage })));
const PastorDashboardPage = lazyPage(() => import('./pages/PastorDashboardPage').then((m) => ({ default: m.PastorDashboardPage })));
const PeoplePage = lazyPage(() => import('./pages/PeoplePage').then((m) => ({ default: m.PeoplePage })));
const PersonFormPage = lazyPage(() => import('./pages/PersonFormPage').then((m) => ({ default: m.PersonFormPage })));
const CareLayout = lazyPage(() => import('./pages/care/CareLayout').then((m) => ({ default: m.CareLayout })));
const AnalyticsLayout = lazyPage(() => import('./pages/analytics/AnalyticsLayout').then((m) => ({ default: m.AnalyticsLayout })));
const SettingsLayout = lazyPage(() => import('./pages/settings/SettingsLayout').then((m) => ({ default: m.SettingsLayout })));
const AdminLayout = lazyPage(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminOverviewPage = lazyPage(() => import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })));
const AdminDocumentsPage = lazyPage(() => import('./pages/admin/AdminDocumentsPage').then((m) => ({ default: m.AdminDocumentsPage })));
const AdminFilePage = lazyPage(() => import('./pages/admin/AdminFilePage').then((m) => ({ default: m.AdminFilePage })));
const AdminRequestsPage = lazyPage(() => import('./pages/admin/AdminRequestsPage').then((m) => ({ default: m.AdminRequestsPage })));
const AdminMeetingsPage = lazyPage(() => import('./pages/admin/AdminMeetingsPage').then((m) => ({ default: m.AdminMeetingsPage })));
const AdminAssetsPage = lazyPage(() => import('./pages/admin/AdminAssetsPage').then((m) => ({ default: m.AdminAssetsPage })));
const AdminAssetOpsPage = lazyPage(() => import('./pages/admin/AdminAssetOpsPage').then((m) => ({ default: m.AdminAssetOpsPage })));
const AdminBookingsPage = lazyPage(() => import('./pages/admin/AdminBookingsPage').then((m) => ({ default: m.AdminBookingsPage })));
const AdminCompliancePage = lazyPage(() => import('./pages/admin/AdminCompliancePage').then((m) => ({ default: m.AdminCompliancePage })));
const AdminContractsPage = lazyPage(() => import('./pages/admin/AdminContractsPage').then((m) => ({ default: m.AdminContractsPage })));
const AdminRecordsPage = lazyPage(() => import('./pages/admin/AdminRecordsPage').then((m) => ({ default: m.AdminRecordsPage })));
const AdminReportsPage = lazyPage(() => import('./pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })));
const PublicDayPage = lazyPage(() => import('./pages/word/PublicDayPage').then((m) => ({ default: m.PublicDayPage })));
const AdminMobilePage = lazyPage(() => import('./pages/mobile/AdminMobilePage').then((m) => ({ default: m.AdminMobilePage })));
const FinanceTransfersPage = lazyPage(() => import('./pages/FinanceTransfersPage').then((m) => ({ default: m.FinanceTransfersPage })));
const VisitorPaperPage = lazyPage(() => import('./pages/VisitorPaperPage').then((m) => ({ default: m.VisitorPaperPage })));
const VisitorProfilePage = lazyPage(() => import('./pages/VisitorProfilePage').then((m) => ({ default: m.VisitorProfilePage })));
const VisitorQrPage = lazyPage(() => import('./pages/VisitorQrPage').then((m) => ({ default: m.VisitorQrPage })));
const VisitorRegisterPage = lazyPage(() => import('./pages/VisitorRegisterPage').then((m) => ({ default: m.VisitorRegisterPage })));
const VisitorsPage = lazyPage(() => import('./pages/VisitorsPage').then((m) => ({ default: m.VisitorsPage })));
const HomecellRollCallPage = lazyPage(() => import('./pages/mobile/HomecellRollCallPage').then((m) => ({ default: m.HomecellRollCallPage })));
const MemberHomePage = lazyPage(() => import('./pages/mobile/MemberHomePage').then((m) => ({ default: m.MemberHomePage })));
const WorkPage = lazyPage(() => import('./work/WorkPage').then((m) => ({ default: m.WorkPage })));
const OutreachTaskPage = lazyPage(() => import('./pages/mobile/OutreachTaskPage').then((m) => ({ default: m.OutreachTaskPage })));

export default function App() {
  return (
    <AuthRoleProvider>
      <SettingsProvider>
      <PeopleProvider>
        <VisitorsProvider>
          <AttendanceProvider>
            <AttendanceOpsProvider>
              <GroupsProvider>
              <FinanceProvider>
              <ServicesProvider>
              <EventRegProvider>
                <AdminProvider>
                <HashRouter>
                  <CareSettingsBridge />
                  <UpdateBanner />
                  <Suspense fallback={<PageLoading />}>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    {/* Open without signing in: emergency contacts only. */}
                    <Route path="/help-now" element={<HelpNowPage />} />
                    {/* A shared devotional: that one day, no sign in. */}
                    <Route path="/daily-word/:date" element={<PublicDayPage />} />
                    <Route path="/pwa-preview" element={<PwaPreviewPage />} />
                    <Route path="/welcome" element={<WelcomePage />} />
                    <Route path="/work" element={<WorkPage />} />
                    <Route path="/mobile/akwaaba" element={<Navigate to="/work?role=akwaaba" replace />} />
                    <Route path="/welcome/sign-in" element={<SignInPage />} />
                    <Route path="/welcome/new" element={<SignInPage start="new" />} />
                    <Route path="/welcome/setup" element={<SetupPage />} />
                    <Route path="/attendance/qr/:id" element={<ServiceQrDisplayPage />} />
                    <Route path="/check-in/:serviceId" element={<SelfCheckInPage />} />
                    <Route path="/hello/:token" element={<HelloPage />} />
                    <Route element={<ShellFor />}>
                      <Route element={<FinanceGate />}>
                        <Route path="/" element={<LeadershipDashboardPage />} />
                      </Route>
                      <Route path="/pastor" element={<PastorDashboardPage />} />
                      <Route path="/people" element={<PeoplePage />} />
                      <Route path="/people/new" element={<PersonFormPage />} />
                      <Route path="/people/children" element={<FeatureGate feature="children"><ChildrenPage /></FeatureGate>} />
                      <Route path="/people/duplicates" element={<DuplicatesMergePage />} />
                      <Route path="/people/households" element={<HouseholdsPage />} />
                      <Route path="/people/transfers" element={<TransfersPage />} />
                      <Route path="/people/import" element={<ImportPeoplePage />} />
                      <Route path="/people/:id/edit" element={<PersonFormPage />} />
                      <Route path="/people/:id" element={<MemberProfilePage />} />
                      <Route path="/visitors" element={<FeatureGate feature="visitors"><VisitorsPage /></FeatureGate>} />
                      <Route path="/visitors/register" element={<FeatureGate feature="visitors"><VisitorRegisterPage /></FeatureGate>} />
                      <Route path="/visitors/qr" element={<FeatureGate feature="visitors.qr"><VisitorQrPage /></FeatureGate>} />
                      <Route path="/visitors/paper" element={<FeatureGate feature="visitors.paper"><VisitorPaperPage /></FeatureGate>} />
                      <Route path="/visitors/tasks" element={<FeatureGate feature="visitors"><FollowUpTasksPage /></FeatureGate>} />
                      <Route path="/visitors/board" element={<FeatureGate feature="visitors"><OutreachBoardPage /></FeatureGate>} />
                      <Route path="/visitors/hand-off" element={<FeatureGate feature="visitors.handoff"><HomecellHandOffPage /></FeatureGate>} />
                      <Route path="/visitors/:id" element={<FeatureGate feature="visitors"><VisitorProfilePage /></FeatureGate>} />
                      <Route path="/assimilation" element={<FeatureGate feature="assimilation"><AssimilationPage /></FeatureGate>} />
                      <Route path="/attendance" element={<AttendancePage />} />
                      <Route path="/attendance/services/:id" element={<ServiceAttendancePage />} />
                      <Route path="/attendance/usher" element={<UsherDeskPage />} />
                      <Route path="/attendance/roll-call" element={<RollCallPage />} />
                      <Route path="/attendance/headcount" element={<HeadcountPage />} />
                      <Route path="/attendance/absentees" element={<AbsenteesPage />} />
                      <Route path="/attendance/import" element={<ImportAttendancePage />} />
                      <Route path="/attendance/corrections" element={<CorrectionsPage />} />
                      <Route path="/attendance/children" element={<FeatureGate feature="children"><ChildrenCheckInPage /></FeatureGate>} />
                      <Route path="/attendance/reports" element={<AttendanceReportsPage />} />
                      <Route path="/groups" element={<FeatureGate feature="groups"><GroupsPage /></FeatureGate>} />
                      <Route path="/groups/new" element={<FeatureGate feature="groups"><GroupWizardPage /></FeatureGate>} />
                      <Route path="/groups/import" element={<GroupsPhasePage title="Import groups" description="Bulk group import is not in the spec yet. To import a member list, use step 4 of the New group wizard or Add members on any group." />} />
                      <Route path="/groups/homecells" element={<FeatureGate feature="groups.homecells"><HomecellsPage /></FeatureGate>} />
                      <Route path="/groups/leader" element={<FeatureGate feature="groups"><LeaderViewPage /></FeatureGate>} />
                      <Route path="/groups/join" element={<FeatureGate feature="groups"><JoinRequestsPage /></FeatureGate>} />
                      <Route path="/groups/skills" element={<FeatureGate feature="groups"><SkillsPage /></FeatureGate>} />
                      <Route path="/groups/reports" element={<FeatureGate feature="groups"><GroupsReportsPage /></FeatureGate>} />
                      <Route path="/groups/:id" element={<FeatureGate feature="groups"><GroupDetailPage /></FeatureGate>} />
                      <Route path="/groups/:id/edit" element={<FeatureGate feature="groups"><GroupWizardPage /></FeatureGate>} />
                      <Route path="/prayer" element={<Navigate to="/care" replace />} />
                      <Route path="/care/*" element={<CareLayout />} />
                      <Route path="/services" element={<ServicesHomePage />} />
                      <Route path="/services/calendar" element={<ServicesCalendarPage />} />
                      <Route path="/services/types" element={<ServiceTypesPage />} />
                      <Route path="/services/types/new" element={<ServiceTypeWizardPage />} />
                      <Route path="/services/types/:id/edit" element={<ServiceTypeWizardPage />} />
                      <Route path="/services/s/:id" element={<ServiceInstancePage />} />
                      <Route path="/services/roster" element={<RosterPlannerPage />} />
                      <Route path="/services/my-duties" element={<MyDutiesPage />} />
                      <Route path="/services/approvals" element={<ApprovalsCentrePage />} />
                      <Route path="/services/planning" element={<ServicesPlanningPage />} />
                      <Route path="/services/events" element={<FeatureGate feature="events"><EventsListPage /></FeatureGate>} />
                      <Route path="/services/events/new" element={<FeatureGate feature="events"><EventWizardPage /></FeatureGate>} />
                      <Route path="/services/events/:id/edit" element={<FeatureGate feature="events"><EventWizardPage /></FeatureGate>} />
                      <Route path="/services/events/:id/form" element={<FeatureGate feature="events"><EventFormBuilderPage /></FeatureGate>} />
                      <Route path="/services/events/:id/register" element={<FeatureGate feature="events"><EventRegisterPage /></FeatureGate>} />
                      <Route path="/services/events/:id" element={<FeatureGate feature="events"><EventDashboardPage /></FeatureGate>} />
                      {/* The GEM oversight accountant only reads the consolidated monthly report. */}
                      <Route element={<FinanceGate />}>
                        <Route path="/finance" element={<FeatureGate feature="finance"><FinancePage /></FeatureGate>} />
                        <Route path="/finance/collections" element={<FeatureGate feature="finance"><CollectionsPage /></FeatureGate>} />
                        <Route path="/finance/collections/:id" element={<FeatureGate feature="finance"><CollectionSheetPage /></FeatureGate>} />
                        <Route path="/finance/income" element={<FeatureGate feature="finance"><FinanceLedgerPage kind="Income" /></FeatureGate>} />
                        <Route path="/finance/income/bulk" element={<FeatureGate feature="finance"><BulkTithePage /></FeatureGate>} />
                        <Route path="/finance/expenses" element={<FeatureGate feature="finance"><FinanceLedgerPage kind="Expense" /></FeatureGate>} />
                        <Route path="/finance/reports" element={<FeatureGate feature="finance"><ReportsInboxPage /></FeatureGate>} />
                        <Route path="/finance/reports/:ledger/:week" element={<FeatureGate feature="finance"><WeeklyReportPage /></FeatureGate>} />
                        <Route path="/finance/transfers" element={<FeatureGate feature="finance"><FinanceTransfersPage /></FeatureGate>} />
                        <Route path="/finance/remittances" element={<FeatureGate feature="finance"><RemittancesPage /></FeatureGate>} />
                        <Route path="/finance/periods" element={<FeatureGate feature="finance"><PeriodsPage /></FeatureGate>} />
                        <Route path="/finance/reversals" element={<FeatureGate feature="finance"><ReversalsPage /></FeatureGate>} />
                        <Route path="/finance/pledges" element={<FeatureGate feature="finance"><PledgesPage /></FeatureGate>} />
                        <Route path="/finance/pledges/:campaignId" element={<FeatureGate feature="finance"><PledgesPage /></FeatureGate>} />
                        <Route path="/finance/reconcile" element={<FeatureGate feature="finance"><ReconcilePage /></FeatureGate>} />
                        <Route path="/finance/receipts" element={<FeatureGate feature="finance"><ReceiptsPage /></FeatureGate>} />
                        <Route path="/finance/online-giving" element={<FeatureGate feature="finance"><GivingAccountsPage /></FeatureGate>} />
                        <Route path="/finance/member-giving" element={<FeatureGate feature="finance"><MemberGivingPage section="confirm" /></FeatureGate>} />
                        <Route path="/finance/member-giving/ledgers" element={<FeatureGate feature="finance"><MemberGivingPage section="ledgers" /></FeatureGate>} />
                        <Route path="/finance/member-giving/ledgers/:memberId" element={<FeatureGate feature="finance"><MemberGivingPage section="ledgers" /></FeatureGate>} />
                        <Route path="/finance/member-giving/dues" element={<FeatureGate feature="finance"><MemberGivingPage section="dues" /></FeatureGate>} />
                        <Route path="/finance/member-giving/reconcile" element={<FeatureGate feature="finance"><MemberGivingPage section="reconcile" /></FeatureGate>} />
                        <Route path="/finance/member-giving/reports" element={<FeatureGate feature="finance"><MemberGivingPage section="reports" /></FeatureGate>} />
                        <Route path="/finance/budgets" element={<FeatureGate feature="finance"><BudgetsPage /></FeatureGate>} />
                        <Route path="/finance/projects" element={<FeatureGate feature="finance"><ProjectsPage /></FeatureGate>} />
                      </Route>
                      <Route path="/finance/monthly" element={<FeatureGate feature="finance"><MonthlyReportPage /></FeatureGate>} />
                      <Route path="/finance/library" element={<FeatureGate feature="finance"><ReportsLibraryPage /></FeatureGate>} />
                      <Route path="/finance/requisitions" element={<FeatureGate feature="finance"><RequisitionsPage /></FeatureGate>} />
                      <Route path="/communication/*" element={<FeatureGate feature="communication"><CommunicationLayout /></FeatureGate>} />
                      <Route path="/reports" element={<Navigate to="/analytics/reports" replace />} />
                      <Route path="/analytics/*" element={<AnalyticsLayout />} />
                      <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={<AdminOverviewPage />} />
                        <Route path="documents" element={<AdminDocumentsPage />} />
                        <Route path="documents/:docId" element={<AdminFilePage />} />
                        <Route path="assets" element={<AdminAssetsPage />} />
                        <Route path="assets/borrowed" element={<AdminAssetsPage />} />
                        <Route path="assets/maintenance" element={<AdminAssetsPage />} />
                        <Route path="assets/stock" element={<AdminAssetOpsPage />} />
                        <Route path="assets/supplies" element={<AdminAssetOpsPage />} />
                        <Route path="assets/disposed" element={<AdminAssetOpsPage />} />
                        <Route path="bookings/*" element={<AdminBookingsPage />} />
                        <Route path="meetings/*" element={<AdminMeetingsPage />} />
                        <Route path="requests/*" element={<AdminRequestsPage />} />
                        <Route path="records/contracts" element={<AdminContractsPage />} />
                        <Route path="records/*" element={<AdminRecordsPage />} />
                        <Route path="compliance/*" element={<AdminCompliancePage />} />
                        <Route path="reports" element={<AdminReportsPage />} />
                      </Route>
                      <Route path="/settings" element={<SettingsLayout />}>
                        <Route index element={<SettingsOverviewPage />} />
                        <Route path="branches" element={<BranchesPage />} />
                        <Route path="branches/:branchId" element={<BranchWorkspacePage />} />
                        <Route path="templates" element={<TemplatesPage />} />
                        <Route path="features" element={<FeaturesPage />} />
                        <Route path="roles" element={<RolesPage />} />
                        <Route path="users" element={<UsersPage />} />
                        <Route path="positions" element={<PositionsPage />} />
                        <Route path="approvals" element={<ApprovalsPage />} />
                        <Route path=":page" element={<SettingsRegistryPage />} />
                      </Route>
                      <Route path="/mobile/outreach" element={<FeatureGate feature="visitors"><OutreachTaskPage /></FeatureGate>} />
                      <Route path="/mobile/rollcall" element={<FeatureGate feature="groups.homecells"><HomecellRollCallPage /></FeatureGate>} />
                      <Route path="/mobile/member" element={<MemberHomePage />} />
                      <Route path="/word" element={<WordLayout />}>
                        <Route index element={<WordCalendarTab />} />
                        <Route path="devotionals" element={<DevotionalsTab />} />
                        <Route path="verses" element={<MemoryVersesTab />} />
                        <Route path="plans" element={<ReadingPlansTab />} />
                        <Route path="library" element={<BibleLibraryPage embedded />} />
                        <Route path="questions" element={<QuestionsTab />} />
                        <Route path="insights" element={<InsightsTab />} />
                      </Route>
                      <Route path="/mobile/admin" element={<AdminMobilePage />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                  </Routes>
                  </Suspense>
                </HashRouter>
                </AdminProvider>
              </EventRegProvider>
              </ServicesProvider>
              </FinanceProvider>
              </GroupsProvider>
            </AttendanceOpsProvider>
          </AttendanceProvider>
        </VisitorsProvider>
      </PeopleProvider>
      </SettingsProvider>
    </AuthRoleProvider>
  );
}
