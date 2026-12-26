import { useAuthRole } from '../../context/AuthRoleContext';
import { AppShell } from '../layout/AppShell';
import { MemberShell } from './MemberShell';

/** Members get their own app; everyone else the staff shell. */
export function ShellFor() {
  const { roleId } = useAuthRole();
  return roleId === 'member' ? <MemberShell /> : <AppShell />;
}
