/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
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
import { CommunicationPage } from './pages/CommunicationPage';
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
import { MemberProfilePage } from './pages/MemberProfilePage';
import { OutreachBoardPage } from './pages/OutreachBoardPage';
import { PastorDashboardPage } from './pages/PastorDashboardPage';
import { PeoplePage } from './pages/PeoplePage';
import { PersonFormPage } from './pages/PersonFormPage';
import { PrayerCarePage } from './pages/PrayerCarePage';
import { ReportsPage } from './pages/ReportsPage';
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
import { SettingsPage } from './pages/SettingsPage';
import { FinanceTransfersPage } from './pages/FinanceTransfersPage';
import { VisitorPaperPage } from './pages/VisitorPaperPage';
import { VisitorProfilePage } from './pages/VisitorProfilePage';
import { VisitorQrPage } from './pages/VisitorQrPage';
import { VisitorRegisterPage } from './pages/VisitorRegisterPage';
import { VisitorsPage } from './pages/VisitorsPage';
import { AkwaabaCapturePage } from './pages/mobile/AkwaabaCapturePage';
import { HomecellRollCallPage } from './pages/mobile/HomecellRollCallPage';
import { MemberHomePage } from './pages/mobile/MemberHomePage';
import { OutreachTaskPage } from './pages/mobile/OutreachTaskPage';

export default function App() {
  return (
    <AuthRoleProvider>
      <PeopleProvider>
        <VisitorsProvider>
          <AttendanceProvider>
            <AttendanceOpsProvider>
              <GroupsProvider>
              <FinanceProvider>
              <ServicesProvider>
              <EventRegProvider>
                <HashRouter>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/attendance/qr/:id" element={<ServiceQrDisplayPage />} />
                    <Route path="/check-in/:serviceId" element={<SelfCheckInPage />} />
                    <Route element={<AppShell />}>
                      <Route element={<FinanceGate />}>
                        <Route path="/" element={<LeadershipDashboardPage />} />
                      </Route>
                      <Route path="/pastor" element={<PastorDashboardPage />} />
                      <Route path="/people" element={<PeoplePage />} />
                      <Route path="/people/new" element={<PersonFormPage />} />
                      <Route path="/people/children" element={<ChildrenPage />} />
                      <Route path="/people/duplicates" element={<DuplicatesMergePage />} />
                      <Route path="/people/households" element={<HouseholdsPage />} />
                      <Route path="/people/transfers" element={<TransfersPage />} />
                      <Route path="/people/import" element={<ImportPeoplePage />} />
                      <Route path="/people/:id/edit" element={<PersonFormPage />} />
                      <Route path="/people/:id" element={<MemberProfilePage />} />
                      <Route path="/visitors" element={<VisitorsPage />} />
                      <Route path="/visitors/register" element={<VisitorRegisterPage />} />
                      <Route path="/visitors/qr" element={<VisitorQrPage />} />
                      <Route path="/visitors/paper" element={<VisitorPaperPage />} />
                      <Route path="/visitors/tasks" element={<FollowUpTasksPage />} />
                      <Route path="/visitors/board" element={<OutreachBoardPage />} />
                      <Route path="/visitors/hand-off" element={<HomecellHandOffPage />} />
                      <Route path="/visitors/:id" element={<VisitorProfilePage />} />
                      <Route path="/assimilation" element={<AssimilationPage />} />
                      <Route path="/attendance" element={<AttendancePage />} />
                      <Route path="/attendance/services/:id" element={<ServiceAttendancePage />} />
                      <Route path="/attendance/usher" element={<UsherDeskPage />} />
                      <Route path="/attendance/roll-call" element={<RollCallPage />} />
                      <Route path="/attendance/headcount" element={<HeadcountPage />} />
                      <Route path="/attendance/absentees" element={<AbsenteesPage />} />
                      <Route path="/attendance/import" element={<ImportAttendancePage />} />
                      <Route path="/attendance/corrections" element={<CorrectionsPage />} />
                      <Route path="/attendance/children" element={<ChildrenCheckInPage />} />
                      <Route path="/attendance/reports" element={<AttendanceReportsPage />} />
                      <Route path="/groups" element={<GroupsPage />} />
                      <Route path="/groups/new" element={<GroupWizardPage />} />
                      <Route path="/groups/import" element={<GroupsPhasePage title="Import groups" description="Bulk group import is not in the spec yet. To import a member list, use step 4 of the New group wizard or Add members on any group." />} />
                      <Route path="/groups/homecells" element={<HomecellsPage />} />
                      <Route path="/groups/leader" element={<LeaderViewPage />} />
                      <Route path="/groups/join" element={<JoinRequestsPage />} />
                      <Route path="/groups/skills" element={<SkillsPage />} />
                      <Route path="/groups/reports" element={<GroupsReportsPage />} />
                      <Route path="/groups/:id" element={<GroupDetailPage />} />
                      <Route path="/groups/:id/edit" element={<GroupWizardPage />} />
                      <Route path="/prayer" element={<PrayerCarePage />} />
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
                      <Route path="/services/events" element={<EventsListPage />} />
                      <Route path="/services/events/new" element={<EventWizardPage />} />
                      <Route path="/services/events/:id/edit" element={<EventWizardPage />} />
                      <Route path="/services/events/:id/form" element={<EventFormBuilderPage />} />
                      <Route path="/services/events/:id/register" element={<EventRegisterPage />} />
                      <Route path="/services/events/:id" element={<EventDashboardPage />} />
                      {/* The GEM oversight accountant only reads the consolidated monthly report. */}
                      <Route element={<FinanceGate />}>
                        <Route path="/finance" element={<FinancePage />} />
                        <Route path="/finance/collections" element={<CollectionsPage />} />
                        <Route path="/finance/collections/:id" element={<CollectionSheetPage />} />
                        <Route path="/finance/income" element={<FinanceLedgerPage kind="Income" />} />
                        <Route path="/finance/income/bulk" element={<BulkTithePage />} />
                        <Route path="/finance/expenses" element={<FinanceLedgerPage kind="Expense" />} />
                        <Route path="/finance/reports" element={<ReportsInboxPage />} />
                        <Route path="/finance/reports/:ledger/:week" element={<WeeklyReportPage />} />
                        <Route path="/finance/transfers" element={<FinanceTransfersPage />} />
                        <Route path="/finance/remittances" element={<RemittancesPage />} />
                        <Route path="/finance/periods" element={<PeriodsPage />} />
                        <Route path="/finance/reversals" element={<ReversalsPage />} />
                        <Route path="/finance/pledges" element={<PledgesPage />} />
                        <Route path="/finance/reconcile" element={<ReconcilePage />} />
                        <Route path="/finance/receipts" element={<ReceiptsPage />} />
                        <Route path="/finance/budgets" element={<BudgetsPage />} />
                        <Route path="/finance/projects" element={<ProjectsPage />} />
                      </Route>
                      <Route path="/finance/monthly" element={<MonthlyReportPage />} />
                      <Route path="/finance/library" element={<ReportsLibraryPage />} />
                      <Route path="/finance/requisitions" element={<RequisitionsPage />} />
                      <Route path="/communication" element={<CommunicationPage />} />
                      <Route path="/reports" element={<ReportsPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/mobile/akwaaba" element={<AkwaabaCapturePage />} />
                      <Route path="/mobile/outreach" element={<OutreachTaskPage />} />
                      <Route path="/mobile/rollcall" element={<HomecellRollCallPage />} />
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
    </AuthRoleProvider>
  );
}
