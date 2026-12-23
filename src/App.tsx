/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthRoleProvider } from './context/AuthRoleContext';
import { PeopleProvider } from './context/PeopleContext';
import { AssimilationPage } from './pages/AssimilationPage';
import { AttendancePage } from './pages/AttendancePage';
import { CommunicationPage } from './pages/CommunicationPage';
import { FinancePage } from './pages/FinancePage';
import { GroupsPage } from './pages/GroupsPage';
import { LeadershipDashboardPage } from './pages/LeadershipDashboardPage';
import { LoginPage } from './pages/LoginPage';
import { MemberProfilePage } from './pages/MemberProfilePage';
import { PastorDashboardPage } from './pages/PastorDashboardPage';
import { PeoplePage } from './pages/PeoplePage';
import { PrayerCarePage } from './pages/PrayerCarePage';
import { ReportsPage } from './pages/ReportsPage';
import { ServicesPage } from './pages/ServicesPage';
import { SettingsPage } from './pages/SettingsPage';
import { VisitorsPage } from './pages/VisitorsPage';
import { AkwaabaCapturePage } from './pages/mobile/AkwaabaCapturePage';
import { HomecellRollCallPage } from './pages/mobile/HomecellRollCallPage';
import { MemberHomePage } from './pages/mobile/MemberHomePage';
import { OutreachTaskPage } from './pages/mobile/OutreachTaskPage';

export default function App() {
  return (
    <AuthRoleProvider>
      <PeopleProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<AppShell />}>
              <Route path="/" element={<LeadershipDashboardPage />} />
              <Route path="/pastor" element={<PastorDashboardPage />} />
              <Route path="/people" element={<PeoplePage />} />
              <Route path="/people/:id" element={<MemberProfilePage />} />
              <Route path="/visitors" element={<VisitorsPage />} />
              <Route path="/assimilation" element={<AssimilationPage />} />
              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/groups" element={<GroupsPage />} />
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
      </PeopleProvider>
    </AuthRoleProvider>
  );
}
