/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CareSettingsBridge } from './care/CareSettingsBridge';
import { lazy, Suspense } from 'react';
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
const ServicesHomePage = lazy(() => import('./pages/ServicesHomePage'));
const ServicesCalendarPage = lazy(() => import('./pages/ServicesCalendarPage'));
const ServiceTypesPage = lazy(() => import('./pages/ServiceTypesPage'));
const ServiceTypeWizardPage = lazy(() => import('./pages/ServiceTypeWizardPage'));
const RosterPlannerPage = lazy(() => import('./pages/RosterPlannerPage'));
const MyDutiesPage = lazy(() => import('./pages/MyDutiesPage'));
const ApprovalsCentrePage = lazy(() => import('./pages/ApprovalsCentrePage'));
const ServicesPlanningPage = lazy(() => import('./pages/ServicesPlanningPage'));
const EventsListPage = lazy(() => import('./pages/EventsListPage'));
const EventWizardPage = lazy(() => import('./pages/EventWizardPage'));
const EventFormBuilderPage = lazy(() => import('./pages/EventFormBuilderPage'));
const EventDashboardPage = lazy(() => import('./pages/EventDashboardPage'));
const EventRegisterPage = lazy(() => import('./pages/EventRegisterPage'));
const ServiceInstancePage = lazy(() => import('./pages/ServiceInstancePage'));
const SettingsOverviewPage = lazy(() => import('./pages/settings/SettingsOverviewPage'));
const SettingsRegistryPage = lazy(() => import('./pages/settings/SettingsRegistryPage'));
const BranchWorkspacePage = lazy(() => import('./pages/settings/BranchWorkspacePage'));
const BranchesPage = lazy(() => import('./pages/settings/BranchesPage'));
const TemplatesPage = lazy(() => import('./pages/settings/TemplatesPage'));
const FeaturesPage = lazy(() => import('./pages/settings/FeaturesPage'));
const RolesPage = lazy(() => import('./pages/settings/RolesPage'));
const UsersPage = lazy(() => import('./pages/settings/UsersPage'));
const PositionsPage = lazy(() => import('./pages/settings/PositionsPage'));
const ApprovalsPage = lazy(() => import('./pages/settings/ApprovalsPage'));
const PwaPreviewPage = lazy(() => import('./pages/pwa/PwaPreviewPage').then((m) => ({ default: m.PwaPreviewPage })));
const WelcomePage = lazy(() => import('./pages/member/WelcomePage').then((m) => ({ default: m.WelcomePage })));
const SignInPage = lazy(() => import('./pages/member/SignInPage').then((m) => ({ default: m.SignInPage })));
const SetupPage = lazy(() => import('./pages/member/SetupPage').then((m) => ({ default: m.SetupPage })));
const AssimilationPage = lazy(() => import('./pages/AssimilationPage').then((m) => ({ default: m.AssimilationPage })));
const AttendancePage = lazy(() => import('./pages/AttendancePage').then((m) => ({ default: m.AttendancePage })));
const ServiceAttendancePage = lazy(() => import('./pages/ServiceAttendancePage').then((m) => ({ default: m.ServiceAttendancePage })));
const SelfCheckInPage = lazy(() => import('./pages/SelfCheckInPage').then((m) => ({ default: m.SelfCheckInPage })));
const ServiceQrDisplayPage = lazy(() => import('./pages/ServiceQrDisplayPage').then((m) => ({ default: m.ServiceQrDisplayPage })));
const UsherDeskPage = lazy(() => import('./pages/UsherDeskPage').then((m) => ({ default: m.UsherDeskPage })));
const RollCallPage = lazy(() => import('./pages/RollCallPage').then((m) => ({ default: m.RollCallPage })));
const HeadcountPage = lazy(() => import('./pages/HeadcountPage').then((m) => ({ default: m.HeadcountPage })));
const AbsenteesPage = lazy(() => import('./pages/AbsenteesPage').then((m) => ({ default: m.AbsenteesPage })));
const CorrectionsPage = lazy(() => import('./pages/CorrectionsPage').then((m) => ({ default: m.CorrectionsPage })));
const GroupDetailPage = lazy(() => import('./pages/GroupDetailPage').then((m) => ({ default: m.GroupDetailPage })));
const GroupsPhasePage = lazy(() => import('./pages/GroupsPhasePage').then((m) => ({ default: m.GroupsPhasePage })));
const GroupWizardPage = lazy(() => import('./pages/GroupWizardPage').then((m) => ({ default: m.GroupWizardPage })));
const GroupsReportsPage = lazy(() => import('./pages/GroupsReportsPage').then((m) => ({ default: m.GroupsReportsPage })));
const JoinRequestsPage = lazy(() => import('./pages/JoinRequestsPage').then((m) => ({ default: m.JoinRequestsPage })));
const SkillsPage = lazy(() => import('./pages/SkillsPage').then((m) => ({ default: m.SkillsPage })));
const HomecellsPage = lazy(() => import('./pages/HomecellsPage').then((m) => ({ default: m.HomecellsPage })));
const LeaderViewPage = lazy(() => import('./pages/LeaderViewPage').then((m) => ({ default: m.LeaderViewPage })));
const ImportAttendancePage = lazy(() => import('./pages/ImportAttendancePage').then((m) => ({ default: m.ImportAttendancePage })));
const AttendanceReportsPage = lazy(() => import('./pages/AttendanceReportsPage').then((m) => ({ default: m.AttendanceReportsPage })));
const ChildrenCheckInPage = lazy(() => import('./pages/ChildrenCheckInPage').then((m) => ({ default: m.ChildrenCheckInPage })));
const ChildrenPage = lazy(() => import('./pages/ChildrenPage').then((m) => ({ default: m.ChildrenPage })));
const CommunicationLayout = lazy(() => import('./pages/communication/CommunicationLayout').then((m) => ({ default: m.CommunicationLayout })));
const FinancePage = lazy(() => import('./pages/FinancePage').then((m) => ({ default: m.FinancePage })));
const CollectionsPage = lazy(() => import('./pages/CollectionsPage').then((m) => ({ default: m.CollectionsPage })));
const CollectionSheetPage = lazy(() => import('./pages/CollectionSheetPage').then((m) => ({ default: m.CollectionSheetPage })));
const BulkTithePage = lazy(() => import('./pages/BulkTithePage').then((m) => ({ default: m.BulkTithePage })));
const MonthlyReportPage = lazy(() => import('./pages/MonthlyReportPage').then((m) => ({ default: m.MonthlyReportPage })));
const PeriodsPage = lazy(() => import('./pages/PeriodsPage').then((m) => ({ default: m.PeriodsPage })));
const ReportsLibraryPage = lazy(() => import('./pages/ReportsLibraryPage').then((m) => ({ default: m.ReportsLibraryPage })));
const RemittancesPage = lazy(() => import('./pages/RemittancesPage').then((m) => ({ default: m.RemittancesPage })));
const ReportsInboxPage = lazy(() => import('./pages/ReportsInboxPage').then((m) => ({ default: m.ReportsInboxPage })));
const ReversalsPage = lazy(() => import('./pages/ReversalsPage').then((m) => ({ default: m.ReversalsPage })));
const TransfersPage = lazy(() => import('./pages/TransfersPage').then((m) => ({ default: m.TransfersPage })));
const WeeklyReportPage = lazy(() => import('./pages/WeeklyReportPage').then((m) => ({ default: m.WeeklyReportPage })));
const FinanceLedgerPage = lazy(() => import('./pages/FinanceLedgerPage').then((m) => ({ default: m.FinanceLedgerPage })));
const PledgesPage = lazy(() => import('./pages/PledgesPage').then((m) => ({ default: m.PledgesPage })));
const BibleLibraryPage = lazy(() => import('./pages/word/BibleLibraryPage').then((m) => ({ default: m.BibleLibraryPage })));
const WordLayout = lazy(() => import('./pages/word/WordLayout').then((m) => ({ default: m.WordLayout })));
const WordCalendarTab = lazy(() => import('./pages/word/WordCalendarTab').then((m) => ({ default: m.WordCalendarTab })));
const DevotionalsTab = lazy(() => import('./pages/word/DevotionalsTab').then((m) => ({ default: m.DevotionalsTab })));
const MemoryVersesTab = lazy(() => import('./pages/word/MemoryVersesTab').then((m) => ({ default: m.MemoryVersesTab })));
const WordPlaceholderTab = lazy(() => import('./pages/word/WordPlaceholderTab').then((m) => ({ default: m.WordPlaceholderTab })));
const RequisitionsPage = lazy(() => import('./pages/RequisitionsPage').then((m) => ({ default: m.RequisitionsPage })));
const ReconcilePage = lazy(() => import('./pages/ReconcilePage').then((m) => ({ default: m.ReconcilePage })));
const ReceiptsPage = lazy(() => import('./pages/ReceiptsPage').then((m) => ({ default: m.ReceiptsPage })));
const BudgetsPage = lazy(() => import('./pages/BudgetsPage').then((m) => ({ default: m.BudgetsPage })));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const FollowUpTasksPage = lazy(() => import('./pages/FollowUpTasksPage').then((m) => ({ default: m.FollowUpTasksPage })));
const GroupsPage = lazy(() => import('./pages/GroupsPage').then((m) => ({ default: m.GroupsPage })));
const DuplicatesMergePage = lazy(() => import('./pages/DuplicatesMergePage').then((m) => ({ default: m.DuplicatesMergePage })));
const HomecellHandOffPage = lazy(() => import('./pages/HomecellHandOffPage').then((m) => ({ default: m.HomecellHandOffPage })));
const HouseholdsPage = lazy(() => import('./pages/HouseholdsPage').then((m) => ({ default: m.HouseholdsPage })));
const ImportPeoplePage = lazy(() => import('./pages/ImportPeoplePage').then((m) => ({ default: m.ImportPeoplePage })));
const LeadershipDashboardPage = lazy(() => import('./pages/LeadershipDashboardPage').then((m) => ({ default: m.LeadershipDashboardPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const HelpNowPage = lazy(() => import('./pages/care/HelpNowPage').then((m) => ({ default: m.HelpNowPage })));
const MemberProfilePage = lazy(() => import('./pages/MemberProfilePage').then((m) => ({ default: m.MemberProfilePage })));
const OutreachBoardPage = lazy(() => import('./pages/OutreachBoardPage').then((m) => ({ default: m.OutreachBoardPage })));
const PastorDashboardPage = lazy(() => import('./pages/PastorDashboardPage').then((m) => ({ default: m.PastorDashboardPage })));
const PeoplePage = lazy(() => import('./pages/PeoplePage').then((m) => ({ default: m.PeoplePage })));
const PersonFormPage = lazy(() => import('./pages/PersonFormPage').then((m) => ({ default: m.PersonFormPage })));
const CareLayout = lazy(() => import('./pages/care/CareLayout').then((m) => ({ default: m.CareLayout })));
const AnalyticsLayout = lazy(() => import('./pages/analytics/AnalyticsLayout').then((m) => ({ default: m.AnalyticsLayout })));
const SettingsLayout = lazy(() => import('./pages/settings/SettingsLayout').then((m) => ({ default: m.SettingsLayout })));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })));
const AdminDocumentsPage = lazy(() => import('./pages/admin/AdminDocumentsPage').then((m) => ({ default: m.AdminDocumentsPage })));
const AdminFilePage = lazy(() => import('./pages/admin/AdminFilePage').then((m) => ({ default: m.AdminFilePage })));
const AdminRequestsPage = lazy(() => import('./pages/admin/AdminRequestsPage').then((m) => ({ default: m.AdminRequestsPage })));
const AdminMeetingsPage = lazy(() => import('./pages/admin/AdminMeetingsPage').then((m) => ({ default: m.AdminMeetingsPage })));
const AdminAssetsPage = lazy(() => import('./pages/admin/AdminAssetsPage').then((m) => ({ default: m.AdminAssetsPage })));
const AdminAssetOpsPage = lazy(() => import('./pages/admin/AdminAssetOpsPage').then((m) => ({ default: m.AdminAssetOpsPage })));
const AdminBookingsPage = lazy(() => import('./pages/admin/AdminBookingsPage').then((m) => ({ default: m.AdminBookingsPage })));
const AdminCompliancePage = lazy(() => import('./pages/admin/AdminCompliancePage').then((m) => ({ default: m.AdminCompliancePage })));
const AdminContractsPage = lazy(() => import('./pages/admin/AdminContractsPage').then((m) => ({ default: m.AdminContractsPage })));
const AdminRecordsPage = lazy(() => import('./pages/admin/AdminRecordsPage').then((m) => ({ default: m.AdminRecordsPage })));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })));
const PublicDayPage = lazy(() => import('./pages/word/PublicDayPage').then((m) => ({ default: m.PublicDayPage })));
const AdminMobilePage = lazy(() => import('./pages/mobile/AdminMobilePage').then((m) => ({ default: m.AdminMobilePage })));
const FinanceTransfersPage = lazy(() => import('./pages/FinanceTransfersPage').then((m) => ({ default: m.FinanceTransfersPage })));
const VisitorPaperPage = lazy(() => import('./pages/VisitorPaperPage').then((m) => ({ default: m.VisitorPaperPage })));
const VisitorProfilePage = lazy(() => import('./pages/VisitorProfilePage').then((m) => ({ default: m.VisitorProfilePage })));
const VisitorQrPage = lazy(() => import('./pages/VisitorQrPage').then((m) => ({ default: m.VisitorQrPage })));
const VisitorRegisterPage = lazy(() => import('./pages/VisitorRegisterPage').then((m) => ({ default: m.VisitorRegisterPage })));
const VisitorsPage = lazy(() => import('./pages/VisitorsPage').then((m) => ({ default: m.VisitorsPage })));
const AkwaabaCapturePage = lazy(() => import('./pages/mobile/AkwaabaCapturePage').then((m) => ({ default: m.AkwaabaCapturePage })));
const HomecellRollCallPage = lazy(() => import('./pages/mobile/HomecellRollCallPage').then((m) => ({ default: m.HomecellRollCallPage })));
const MemberHomePage = lazy(() => import('./pages/mobile/MemberHomePage').then((m) => ({ default: m.MemberHomePage })));
const WorkPage = lazy(() => import('./work/WorkPage').then((m) => ({ default: m.WorkPage })));
const OutreachTaskPage = lazy(() => import('./pages/mobile/OutreachTaskPage').then((m) => ({ default: m.OutreachTaskPage })));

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
                    <Route path="/welcome/sign-in" element={<SignInPage />} />
                    <Route path="/welcome/new" element={<SignInPage start="new" />} />
                    <Route path="/welcome/setup" element={<SetupPage />} />
                    <Route path="/attendance/qr/:id" element={<ServiceQrDisplayPage />} />
                    <Route path="/check-in/:serviceId" element={<SelfCheckInPage />} />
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
                        <Route path="/finance/reconcile" element={<FeatureGate feature="finance"><ReconcilePage /></FeatureGate>} />
                        <Route path="/finance/receipts" element={<FeatureGate feature="finance"><ReceiptsPage /></FeatureGate>} />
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
                      <Route path="/mobile/akwaaba" element={<FeatureGate feature="visitors"><AkwaabaCapturePage /></FeatureGate>} />
                      <Route path="/mobile/outreach" element={<FeatureGate feature="visitors"><OutreachTaskPage /></FeatureGate>} />
                      <Route path="/mobile/rollcall" element={<FeatureGate feature="groups.homecells"><HomecellRollCallPage /></FeatureGate>} />
                      <Route path="/mobile/member" element={<MemberHomePage />} />
                      <Route path="/word" element={<WordLayout />}>
                        <Route index element={<WordCalendarTab />} />
                        <Route path="devotionals" element={<DevotionalsTab />} />
                        <Route path="verses" element={<MemoryVersesTab />} />
                        <Route path="plans" element={<WordPlaceholderTab title="Reading plans" description="Whole Bible (1-year balanced & 2-year), New Testament, Gospels, Psalms & Proverbs, and custom church plans." phase="Phase 4" />} />
                        <Route path="library" element={<BibleLibraryPage embedded />} />
                        <Route path="questions" element={<WordPlaceholderTab title="Questions from members" description="Answer questions submitted from devotionals privately without exposing member reading activity." phase="Phase 7" />} />
                        <Route path="insights" element={<WordPlaceholderTab title="Aggregate insights" description="High-level totals only with small-cell (< 5) suppression. Never shows member names, journals, or missed days." phase="Phase 7" />} />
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
