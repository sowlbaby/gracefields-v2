import { CheckCircle2, CircleDashed } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { ACCOUNTS, LedgerId, MONTHS, monthLabel, weekEnded, weeksOfMonth } from '../../data/financeData';

/** The latest month that has ended, which is the one being reconciled. */
export const LAST_ENDED_MONTH = [...MONTHS].reverse().find((m) => weekEnded(weeksOfMonth(m).slice(-1)[0]))!;

/** Accounts (MoMo, POS, bank) not yet reconciled for any ended month. */
export function useUnreconciled(ledgerId: LedgerId) {
  const { reconciliations } = useFinance();
  return MONTHS.filter((m) => m <= LAST_ENDED_MONTH).flatMap((m) => ACCOUNTS.filter((a) => a.ledgerId === ledgerId && reconciliations[`${a.id}|${m}`]?.status !== 'Reconciled').map((a) => ({ account: a, month: m })));
}

/** "Reconciled" or "1 of 3" for a ledger month. */
export function ReconStatus({ ledgerId, month }: { ledgerId: LedgerId; month: string }) {
  const { reconciliations } = useFinance();
  const accounts = ACCOUNTS.filter((a) => a.ledgerId === ledgerId);
  const done = accounts.filter((a) => reconciliations[`${a.id}|${month}`]?.status === 'Reconciled').length;
  if (month > LAST_ENDED_MONTH) return <span className="text-[12px] font-semibold text-[#8A919A]" title={`${monthLabel(month)} has not ended`}>Not due</span>;
  return done === accounts.length ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-bold text-[#23704C]">
      <CheckCircle2 className="h-3.5 w-3.5" />
      Reconciled
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-bold text-[#8A5A12]" title="MoMo wallet, POS merchant and bank account">
      <CircleDashed className="h-3.5 w-3.5" />
      {done} of {accounts.length} accounts
    </span>
  );
}
