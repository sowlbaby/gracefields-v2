import { useAuthRole } from '../../context/AuthRoleContext';
import { useFinance } from '../../context/FinanceContext';
import { LevelView } from '../../data/financeData';
import { financeAccess } from './financeAccess';

/** The level this role is looking at; falls back to the role's home when the last pick isn't allowed. */
export function useFinanceLevel() {
  const { roleId } = useAuthRole();
  const access = financeAccess(roleId);
  const { level, setLevel } = useFinance();
  const view: LevelView = access && level && access.views.includes(level) ? level : access?.home ?? 'church';
  return { access, view, setView: setLevel };
}
