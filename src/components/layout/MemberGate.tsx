import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthRole } from '../../context/AuthRoleContext';
import { MEMBER_REDIRECT, memberMayOpen } from '../../settings/memberRoutes';
import { NotFound } from '../../pages/care/careUi';

/** Members see only their own pages. Any other address gives the normal "Page not found". */
export function MemberGate({ children }: { children: ReactNode }) {
  const { role } = useAuthRole();
  const { pathname } = useLocation();
  if (role.id !== 'member') return <>{children}</>;
  const path = pathname.replace(/\/+$/, '') || '/';
  if (MEMBER_REDIRECT[path]) return <Navigate to={MEMBER_REDIRECT[path]} replace />;
  if (!memberMayOpen(path)) return <div className="px-4"><NotFound /></div>;
  return <>{children}</>;
}
