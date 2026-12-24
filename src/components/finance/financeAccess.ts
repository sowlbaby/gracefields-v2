import { UserRoleId } from '../../types';
import { LedgerId, LevelView } from '../../data/financeData';

export interface FinanceAccess {
  /** Where the role lands; 'church' is the consolidated, read only view. */
  home: LevelView;
  /** Views the level switcher offers; a single entry means the ledger is fixed. */
  views: LevelView[];
  /** Ledger this role types into, if any. */
  recordLedger?: LedgerId;
  /** Can see giver names and individual amounts (every view is logged). */
  individual: boolean;
  /** Resident pastor: totals and charts only. */
  summaryOnly: boolean;
  /** Secretary: report submission status only, no amounts. */
  statusOnly: boolean;
  /** Counter: collection sheets only. */
  countOnly: boolean;
  /** GEM oversight accountant: closed consolidated months only. */
  consolidatedOnly: boolean;
  /** Head of department: own department's requisitions only. */
  requisitionsOnly: boolean;
  department?: string;
  /** Finance roles sign in with two factor. */
  twoFactor: boolean;
  /** Top bar level badge. */
  badge?: { label: string; tone: 'hq' | 'branch' };
}

const ALL: LevelView[] = ['church', 'hq', 'ahodwo', 'branch-1', 'branch-2', 'branch-3', 'branch-4', 'branch-5', 'branch-6', 'branch-7', 'branch-8'];
const base = { individual: false, summaryOnly: false, statusOnly: false, countOnly: false, consolidatedOnly: false, requisitionsOnly: false, twoFactor: false };

export function financeAccess(roleId: UserRoleId): FinanceAccess | null {
  switch (roleId) {
    case 'church-treasurer':
      return { ...base, home: 'church', views: ALL, recordLedger: 'hq', individual: true, twoFactor: true, badge: { label: 'HQ Treasury', tone: 'hq' } };
    case 'hq-finance':
      return { ...base, home: 'hq', views: ALL, recordLedger: 'hq', twoFactor: true, badge: { label: 'HQ Treasury', tone: 'hq' } };
    case 'treasurer':
      return { ...base, home: 'ahodwo', views: ['ahodwo'], recordLedger: 'ahodwo', individual: true, twoFactor: true, badge: { label: 'Ahodwo (Main) Treasury', tone: 'branch' } };
    case 'counter':
      return { ...base, home: 'ahodwo', views: ['ahodwo'], countOnly: true };
    case 'hod':
      return { ...base, home: 'ahodwo', views: ['ahodwo'], requisitionsOnly: true, department: 'Media' };
    case 'gem-accountant':
      return { ...base, home: 'church', views: ['church'], consolidatedOnly: true, twoFactor: true, badge: { label: 'GEM oversight', tone: 'hq' } };
    case 'head-admin':
      return { ...base, home: 'church', views: ALL };
    case 'leadership':
      return { ...base, home: 'church', views: ALL };
    case 'pastor':
      return { ...base, home: 'ahodwo', views: ['ahodwo'], summaryOnly: true };
    case 'admin':
      return { ...base, home: 'church', views: ['church'], statusOnly: true };
    default:
      return null;
  }
}

/** Can open the income and expense ledgers (entry level detail). */
export const canSeeEntries = (a: FinanceAccess | null) => !!a && !a.summaryOnly && !a.statusOnly && !a.countOnly;

/** Who does what in the approval chains (addendum: two treasury levels). */
export function financeRole(roleId: UserRoleId) {
  return {
    /** Final approval of HQ Central weeks, HQ reversals, large HQ expenses and the church month. */
    isGO: roleId === 'leadership',
    /** Approves branch weeks, branch reversals and branch expenses over limit; submits HQ Central weeks. */
    isChurchTreasurer: roleId === 'church-treasurer',
    /** Checks branch weeks and forwards or returns them. */
    isHeadAdmin: roleId === 'head-admin',
    /** Prepares HQ Central weeks. */
    isHqFinance: roleId === 'hq-finance',
    /** Approves small requisitions (threshold to confirm). */
    isPastor: roleId === 'pastor',
    isHod: roleId === 'hod',
  };
}
