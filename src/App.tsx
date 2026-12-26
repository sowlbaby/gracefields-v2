/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PwaPreviewPage } from './pages/pwa/PwaPreviewPage';
import { CareSettingsBridge } from './care/CareSettingsBridge';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShellFor } from './components/member/ShellFor';
import { UpdateBanner } from './components/member/UpdateBanner';
import { WelcomePage } from './pages/member/WelcomePage';
import { SignInPage } from './pages/member/SignInPage';
import { SetupPage } from './pages/member/SetupPage';
import { AuthRoleProvider } from './context/AuthRoleContext';
import { PeopleProvider } from './context/PeopleContext';
import { VisitorsProvider } from './context/VisitorsContext';
import { AttendanceProvider } from './context/AttendanceContext';
import { AttendanceOpsProvider } from './context/AttendanceOpsContext';
import { GroupsProvider } from './context/GroupsContext';
import { AssimilationPage } from './pages/AssimilationPage';
import { AttendancePage } from './pages/AttendancePage';
import { ServiceAttendancePage } from './pages/ServiceAttendancePage';
import { SelfCheckInPage } from './pages/SelfCheckInPage';
import { ServiceQrDisplayPage } from './pages/ServiceQrDisplayPage';
import { UsherDeskPage } from './pages/UsherDeskPage';
import { RollCallPage } from './pages/RollCallPage';
import { HeadcountPage } from './pages/HeadcountPage';
import { AbsenteesPage } from './pages/AbsenteesPage';
import { CorrectionsPage } from './pages/CorrectionsPage';
import { GroupDetailPage } from './pages/GroupDetailPage';
import { GroupsPhasePage } from './pages/GroupsPhasePage';
import { GroupWizardPage } from './pages/GroupWizardPage';
import { GroupsReportsPage } from './pages/GroupsReportsPage';
import { JoinRequestsPage } from './pages/JoinRequestsPage';
import { SkillsPage } from './pages/SkillsPage';
import { HomecellsPage } from './pages/HomecellsPage';
import { LeaderViewPage } from './pages/LeaderViewPage';
import { ImportAttendancePage } from './pages/ImportAttendancePage';
import { AttendanceReportsPage } from './pages/AttendanceReportsPage';
import { ChildrenCheckInPage } from './pages/ChildrenCheckInPage';
import { ChildrenPage } from './pages/ChildrenPage';
import { CommunicationLayout } from './pages/communication/CommunicationLayout';
import { FinancePage } from './pages/FinancePage';
import { CollectionsPage } from './pages/CollectionsPage';
import { CollectionSheetPage } from './pages/CollectionSheetPage';
import { BulkTithePage } from './pages/BulkTithePage';
import { MonthlyReportPage } from './pages/MonthlyReportPage';
import { PeriodsPage } from './pages/PeriodsPage';
import { ReportsLibraryPage } from './pages/ReportsLibraryPage';
import { RemittancesPage } from './pages/RemittancesPage';
import { ReportsInboxPage } from './pages/ReportsInboxPage';
import { ReversalsPage } from './pages/ReversalsPage';
import { TransfersPage } from './pages/TransfersPage';
import { WeeklyReportPage } from './pages/WeeklyReportPage';
import { FinanceLedgerPage } from './pages/FinanceLedgerPage';
import { FinanceProvider } from './context/FinanceContext';
import { FinanceGate } from './components/finance/FinanceGate';
import { PledgesPage } from './pages/PledgesPage';
import { RequisitionsPage } from './pages/RequisitionsPage';
import { ReconcilePage } from './pages/ReconcilePage';
import { ReceiptsPage } from './pages/ReceiptsPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { FollowUpTasksPage } from './pages/FollowUpTasksPage';
import { GroupsPage } from './pages/GroupsPage';
import { DuplicatesMergePage } from './pages/DuplicatesMergePage';
import { HomecellHandOffPage } from './pages/HomecellHandOffPage';
import { HouseholdsPage } from './pages/HouseholdsPage';
import { ImportPeoplePage } from './pages/ImportPeoplePage';
import { LeadershipDashboardPage } from './pages/LeadershipDashboardPage';
import { LoginPage } from './pages/LoginPage';
import { HelpNowPage } from './pages/care/HelpNowPage';
import { MemberProfilePage } from './pages/MemberProfilePage';
import { OutreachBoardPage } from './pages/OutreachBoardPage';
import { PastorDashboardPage } from './pages/PastorDashboardPage';
import { PeoplePage } from './pages/PeoplePage';
import { PersonFormPage } from './pages/PersonFormPage';
import { CareLayout } from './pages/care/CareLayout';
import { AnalyticsLayout } from './pages/analytics/AnalyticsLayout';
import ServicesHomePage from './pages/ServicesHomePage';
import ServicesCalendarPage from './pages/ServicesCalendarPage';
import ServiceTypesPage from './pages/ServiceTypesPage';
import ServiceTypeWizardPage from './pages/ServiceTypeWizardPage';
import RosterPlannerPage from './pages/RosterPlannerPage';
import MyDutiesPage from './pages/MyDutiesPage';
import ApprovalsCentrePage from './pages/ApprovalsCentrePage';
import ServicesPlanningPage from './pages/ServicesPlanningPage';
import EventsListPage from './pages/EventsListPage';
import EventWizardPage from './pages/EventWizardPage';
import EventFormBuilderPage from './pages/EventFormBuilderPage';
import EventDashboardPage from './pages/EventDashboardPage';
import EventRegisterPage from './pages/EventRegisterPage';
import ServiceInstancePage from './pages/ServiceInstancePage';
import { ServicesProvider } from './context/ServicesContext';
import { EventRegProvider } from './context/EventRegContext';
import { SettingsProvider } from './context/SettingsContext';
import { SettingsLayout } from './pages/settings/SettingsLayout';
import { FeatureGate } from './components/settings/FeatureGate';
import SettingsOverviewPage from './pages/settings/SettingsOverviewPage';
import SettingsRegistryPage from './pages/settings/SettingsRegistryPage';
import BranchWorkspacePage from './pages/settings/BranchWorkspacePage';
import BranchesPage from './pages/settings/BranchesPage';
import TemplatesPage from './pages/settings/TemplatesPage';
import FeaturesPage from './pages/settings/FeaturesPage';
import RolesPage from './pages/settings/RolesPage';
import UsersPage from './pages/settings/UsersPage';
import PositionsPage from './pages/settings/PositionsPage';
import ApprovalsPage from './pages/settings/ApprovalsPage';
import { FinanceTransfersPage } from './pages/FinanceTransfersPage';
import { VisitorPaperPage } from './pages/VisitorPaperPage';
import { VisitorProfilePage } from './pages/VisitorProfilePage';
import { VisitorQrPage } from './pages/VisitorQrPage';
import { VisitorRegisterPage } from './pages/VisitorRegisterPage';
import { VisitorsPage } from './pages/VisitorsPage';
import { AkwaabaCapturePage } from './pages/mobile/AkwaabaCapturePage';
import { HomecellRollCallPage } from './pages/mobile/HomecellRollCallPage';
import { MemberHomePage } from './pages/mobile/MemberHomePage';
import { WorkPage } from './work/WorkPage';
import { OutreachTaskPage } from './pages/mobile/OutreachTaskPage';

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
                <HashRouter>
                  <CareSettingsBridge />
                  <UpdateBanner />
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    {/* Open without signing in: emergency contacts only. */}
                    <Route path="/help-now" element={<HelpNowPage />} />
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
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                  </Routes>
                </HashRouter>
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
