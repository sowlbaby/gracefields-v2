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
import { ServicesPage } from './pages/ServicesPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransfersPage } from './pages/TransfersPage';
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
                <HashRouter>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/attendance/qr/:id" element={<ServiceQrDisplayPage />} />
                    <Route path="/check-in/:serviceId" element={<SelfCheckInPage />} />
                    <Route element={<AppShell />}>
                      <Route path="/" element={<LeadershipDashboardPage />} />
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
                      <Route path="/services" element={<ServicesPage />} />
                      <Route path="/finance" element={<FinancePage />} />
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
              </GroupsProvider>
            </AttendanceOpsProvider>
          </AttendanceProvider>
        </VisitorsProvider>
      </PeopleProvider>
    </AuthRoleProvider>
  );
}
