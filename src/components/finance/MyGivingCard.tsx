import { useMemo, useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, fmtDate, fmtGhs, importedGivingHistory, isGiftOf, pledgeProgress } from '../../data/financeData';
import { printStatement } from './exportUtils';
import { GiveOnline } from './GiveOnline';

const YEAR = DEMO_TODAY.slice(0, 4);

/** A member's own giving: posted named gifts this year plus the imported January to September totals. */
export function useMyGiving(person: { id: string; fullName: string }) {
  const { entries, pledges, campaigns } = useFinance();
  return useMemo(() => {
    const gifts = entries.filter((e) => isGiftOf(e, person) && e.status === 'Posted' && e.amount > 0 && e.date.startsWith(YEAR)).sort((a, b) => b.date.localeCompare(a.date));
    const imported = importedGivingHistory(person.fullName).reduce((a, h) => a + h.tithes + h.other, 0);
    const mine = pledges.filter((p) => p.personId === person.id).map((p) => ({ p, campaign: campaigns.find((c) => c.id === p.campaignId)?.name ?? '', ...pledgeProgress(p, entries) }));
    return { gifts, imported, total: imported + gifts.reduce((a, e) => a + e.amount, 0), pledges: mine };
  }, [entries, pledges, campaigns, person]);
}

/** FN18: "My giving" in the member portal. */
export function MyGivingCard({ person }: { person: { id: string; fullName: string; membershipNo?: string; phone?: string; branchId?: string } }) {
  const { receipts } = useFinance();
  const g = useMyGiving(person);
  const [giving, setGiving] = useState(false);
  const statement = () =>
    printStatement({
      church: receipts.header,
      member: person.fullName,
      membershipNo: person.membershipNo,
      year: YEAR,
      imported: g.imported ? fmtGhs(g.imported) : undefined,
      rows: [...g.gifts].reverse().map((e) => ({ date: fmtDate(e.date), category: e.category, method: e.method, amount: fmtGhs(e.amount) })),
      total: fmtGhs(g.total),
    });

  if (giving) return <GiveOnline person={person} onBack={() => setGiving(false)} />;
  return (
    <div className="space-y-4">
      <div className="gf-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-bold text-[#1B2A4E]">My giving</h3>
          <span className="rounded-full bg-[#F1F8E0] px-3 py-1 text-xs font-bold text-[#1B2A4E]">{YEAR}</span>
        </div>
        <p className="mt-3 text-[26px] font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(g.total)}</p>
        <p className="text-[12px] text-[#5C636B]">This year, including January to September from the paper books</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={statement} className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#DDE0E6] text-[12.5px] font-bold text-[#1B2A4E]">
            <Download className="h-4 w-4" />
            Statement
          </button>
          <button type="button" onClick={() => setGiving(true)} className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] text-[12.5px] font-bold text-[#1B2A4E]">
            <Smartphone className="h-4 w-4" />
            Give online
          </button>
        </div>
      </div>

      {g.pledges.map(({ p, campaign, paid, balance, status }) => {
        const pct = Math.min(100, Math.round((paid / p.amount) * 100));
        return (
          <div key={p.id} className="gf-card p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-bold text-[#1B2A4E]">{campaign} pledge</p>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status === 'Behind' ? 'bg-[#E5534B]/12 text-[#B03A33]' : 'bg-[#3BA776]/12 text-[#23704C]'}`}>{status}</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${campaign} pledge progress`}>
              <div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-[12.5px] text-[#363F48]">
              <span className="font-bold tabular-nums">{fmtGhs(paid)}</span> of {fmtGhs(p.amount)} · {fmtGhs(balance)} to go by {fmtDate(p.end)}
            </p>
          </div>
        );
      })}

      <div className="gf-card space-y-2 p-5">
        <h4 className="text-[14px] font-bold text-[#1B2A4E]">Gifts since October</h4>
        {g.gifts.length === 0 && <p className="text-[12.5px] text-[#5C636B]">No named gifts recorded yet.</p>}
        {g.gifts.map((e) => (
          <div key={e.id} className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3 text-[13px]">
            <div>
              <p className="font-bold text-[#1B2A4E]">{e.category}</p>
              <p className="text-xs text-[#8A919A]">{fmtDate(e.date)} · {e.method}</p>
            </div>
            <span className="font-bold tabular-nums text-[#1B2A4E]">{fmtGhs(e.amount)}</span>
          </div>
        ))}
        <p className="pt-1 text-[11.5px] text-[#8A919A]">Anonymous gifts are not linked to you, so they do not appear here.</p>
      </div>
    </div>
  );
}
