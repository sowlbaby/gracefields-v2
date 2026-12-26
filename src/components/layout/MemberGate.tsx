import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthRole } from '../../context/AuthRoleContext';
import { memberMayOpen, memberRedirect } from '../../settings/memberRoutes';
import { NotFound } from '../../pages/care/careUi';

/** Members see only their own pages. Any other address gives the normal "Page not found". */
export function MemberGate({ children }: { children: ReactNode }) {
  const { role } = useAuthRole();
  const { pathname, search } = useLocation();
  if (role.id !== 'member') return <>{children}</>;
  const to = memberRedirect(pathname);
  if (to) {
    // Keep anything the old address carried, such as which chat to open.
    const [base, q] = to.split('?');
    const merged = new URLSearchParams(search);
    new URLSearchParams(q).forEach((v, k) => merged.set(k, v));
    const qs = merged.toString();
    return <Navigate to={qs ? `${base}?${qs}` : base} replace />;
  }
  if (!memberMayOpen(pathname)) return <div className="px-4"><NotFound /></div>;
  return <>{children}</>;
}
