import { lazy } from 'react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { MemberShell } from './MemberShell';

// The staff shell loads only for staff, so members do not download the desktop sidebar and top bar.
const AppShell = lazy(() => import('../layout/AppShell').then((m) => ({ default: m.AppShell })));

/** Members get their own app; everyone else the staff shell. */
export function ShellFor() {
  const { roleId } = useAuthRole();
  return roleId === 'member' ? <MemberShell /> : <AppShell />;
}
