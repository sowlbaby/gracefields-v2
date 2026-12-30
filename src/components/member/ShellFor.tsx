import { lazy } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useSettings } from '../../context/SettingsContext';
import { usePhone } from '../../work/DesktopOnly';
import { choseFullSystem, workRolesOf } from '../../work/roles';
import { MemberShell } from './MemberShell';

// The staff shell loads only for staff, so members do not download the desktop sidebar and top bar.
const AppShell = lazy(() => import('../layout/AppShell').then((m) => ({ default: m.AppShell })));

/**
 * Members get their own app; everyone else the staff shell. On a phone, staff with work screens who open
 * the home page or their start page go to the work view; links to a record still open that record.
 */
export function ShellFor() {
  const { roleId, role } = useAuthRole();
  const { user } = useSettings();
  const { pathname } = useLocation();
  const phone = usePhone();
  if (roleId === 'member') return <MemberShell />;
  const start = pathname === '/' || pathname === role.defaultPath;
  if (phone && start && workRolesOf(user).length > 0 && !choseFullSystem(roleId)) return <Navigate to="/work" replace />;
  return <AppShell />;
}
