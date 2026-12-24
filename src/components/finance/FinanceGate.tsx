import { Navigate, Outlet } from 'react-router-dom';
import { useAuthRole } from '../../context/AuthRoleContext';
import { financeAccess } from './financeAccess';

/** Keeps single-purpose finance roles on their one screen: the GEM accountant on the approved monthly report, heads of department on requisitions. */
export function FinanceGate() {
  const access = financeAccess(useAuthRole().roleId);
  if (access?.consolidatedOnly) return <Navigate to="/finance/monthly" replace />;
  if (access?.requisitionsOnly) return <Navigate to="/finance/requisitions" replace />;
  return <Outlet />;
}
