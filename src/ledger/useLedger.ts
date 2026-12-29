import { useCallback } from 'react';
import { useFinance } from '../context/FinanceContext';
import { usePeople } from '../context/PeopleContext';
import { DEMO_TODAY, LEDGERS, LedgerId, Pledge } from '../data/financeData';
import { MEMBER_ACCOUNTS } from '../member/accounts';
import { Ctx, Result } from './rules';
import { readLedger, useLedgerState, writeLedger } from './store';
import { Income } from './types';

const asLedger = (b?: string): LedgerId | undefined => (LEDGERS.some((l) => l.id === b) ? (b as LedgerId) : undefined);

/**
 * The ledger with Finance and People: the context the rules need, and `run`, which saves a rule's
 * result. Income the rule made goes into Finance in the same step, so ledger and books never differ.
 */
export function useLedger() {
  const fin = useFinance();
  const { people } = usePeople();
  const state = useLedgerState();
  const ctx = useCallback(
    (): Ctx => ({
      today: DEMO_TODAY,
      pledges: fin.pledges,
      campaigns: fin.campaigns,
      income: fin.entries,
      isLocked: fin.isLocked,
      // Home branch from People or the member app; else where they give (newest ledger line).
      memberBranch: (id) => asLedger(people.find((p) => p.id === id)?.branchId) ?? asLedger(MEMBER_ACCOUNTS.find((a) => a.personId === id)?.branchId) ?? state.ledger.find((l) => l.memberId === id)?.branchId,
    }),
    [fin.pledges, fin.campaigns, fin.entries, fin.isLocked, people, state.ledger],
  );
  const { postLedgerIncome, putPledge } = fin;
  const run = useCallback(
    <T extends object>(r: Result<T>): Result<T> => {
      if (!r.ok) return r;
      const made = r as { income?: Income[]; reversedIncome?: { id: string; reversedBy: string }; pledge?: Pledge };
      // The rule worked on the latest state, so nothing written in between is lost.
      writeLedger(r.state);
      if (made.income?.length || made.reversedIncome) postLedgerIncome(made.income ?? [], made.reversedIncome);
      if (made.pledge) putPledge(made.pledge);
      return r;
    },
    [postLedgerIncome, putPledge],
  );
  return { state, ctx, run, read: readLedger };
}
