import { useMemo } from 'react';
import { Notice } from '../comms/notifications';
import { NEUTRAL_TEXT } from '../comms/types';
import { useFinance } from '../context/FinanceContext';
import { DEMO_NOW, DEMO_TODAY } from '../data/financeData';
import { regPersonId } from '../member/accounts';
import { showsGiving, useMemberAccount } from '../member/useMemberApp';
import { scopeName } from '../settings/branches';
import { useSettingValue } from '../settings/useProcessRules';
import { givingMessages } from './messages';
import { useLedgerState } from './store';

const RECENT_DAYS = 14;

/**
 * The member's recent giving messages as bell items. Giving is private, so each shows only the neutral line
 * and opens Giving messages behind the PIN, where the details are.
 */
export function useGivingNotices(on: boolean): Notice[] {
  const a = useMemberAccount();
  const { pledges, campaigns } = useFinance();
  const state = useLedgerState();
  const allowed = on && showsGiving(a, useSettingValue<boolean>('portal.giving', scopeName(a.branchId)));
  return useMemo(() => {
    if (!allowed) return [];
    const now = Date.parse(DEMO_NOW);
    return givingMessages(state, regPersonId(a), { pledges, campaigns }, DEMO_TODAY)
      .map((m) => ({ m, ago: Math.max(0, Math.round((now - Date.parse(m.at)) / 60000)) }))
      .filter(({ ago }) => ago <= RECENT_DAYS * 1440)
      .map(({ m, ago }): Notice => ({ id: m.id, tab: m.action ? 'action' : 'update', title: NEUTRAL_TEXT, ago, path: '/mobile/member?tab=gmessages', private: true }));
  }, [allowed, state, a, pledges, campaigns]);
}
