import { financeAccess } from '../components/finance/financeAccess';
import { UserRoleId } from '../types';
import { Actor } from './types';

/**
 * Staff member records, so nobody confirms a payment in their own name. Matches the sample people.
 * SERVER: the signed in user's own person id comes from the session.
 */
const STAFF_PERSON: Record<string, string> = {
  'Mr. Kofi Owusu': 'pt-kofi-owusu',
  'Mr. Kwame Adjei': 'pt-kwame-adjei',
  'Rev. Kwabena Asante': 'pt-kwabena-asante',
};

/**
 * How the giving rules see a desktop role. Branch treasurer: own branch. Church Treasurer: every branch (HQ finance
 * in the brief). Roles that cannot see giver names (HQ finance clerk, pastors, leadership, admin) get totals only.
 */
export function ledgerActor(roleId: UserRoleId, personaName: string): Actor {
  const access = financeAccess(roleId);
  const personId = STAFF_PERSON[personaName];
  if (access?.individual && roleId === 'church-treasurer') return { name: personaName, personId, role: 'hq-finance' };
  if (access?.individual && access.recordLedger && access.recordLedger !== 'hq') return { name: personaName, personId, role: 'branch-treasurer', branchId: access.recordLedger };
  if (roleId === 'pastor' || roleId === 'leadership') return { name: personaName, personId, role: 'pastor' };
  if (roleId === 'admin' || roleId === 'head-admin') return { name: personaName, personId, role: 'admin' };
  return { name: personaName, personId, role: 'none' };
}
