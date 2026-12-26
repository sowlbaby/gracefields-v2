import { useMemo } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, importedGivingHistory, isGiftOf, pledgeProgress } from '../../data/financeData';

const YEAR = DEMO_TODAY.slice(0, 4);

/** A member's own giving (the member app's Giving page, pages/member/GivingTab): posted named gifts this year plus the imported January to September totals. */
export function useMyGiving(person: { id: string; fullName: string }) {
  const { entries, pledges, campaigns } = useFinance();
  return useMemo(() => {
    const gifts = entries.filter((e) => isGiftOf(e, person) && e.status === 'Posted' && e.amount > 0 && e.date.startsWith(YEAR)).sort((a, b) => b.date.localeCompare(a.date));
    const imported = importedGivingHistory(person.fullName).reduce((a, h) => a + h.tithes + h.other, 0);
    const mine = pledges.filter((p) => p.personId === person.id).map((p) => ({ p, campaign: campaigns.find((c) => c.id === p.campaignId)?.name ?? '', ...pledgeProgress(p, entries) }));
    return { gifts, imported, total: imported + gifts.reduce((a, e) => a + e.amount, 0), pledges: mine };
  }, [entries, pledges, campaigns, person]);
}
