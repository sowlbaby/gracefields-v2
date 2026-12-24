import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Download, HandCoins, History, Lock, Wallet } from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, FinanceEntry, fmtDate, fmtGhs, importedGivingHistory, isGiftOf, ledgerName, monthLabel, pledgeProgress, weekOf } from '../../data/financeData';
import { printStatement } from './exportUtils';
import { EntryDrawer } from './EntryDrawer';
import { financeAccess } from './financeAccess';
import { KpiTile, MethodIcon } from './financeUi';

const YEAR = DEMO_TODAY.slice(0, 4);
const MONTHS = Array.from({ length: 12 }, (_, i) => `${YEAR}-${String(i + 1).padStart(2, '0')}`);
const THIS_MONTH = DEMO_TODAY.slice(0, 7);

/** Live "Tithe paid this period" flag: a posted tithe this month, else the flag held on the person. */
export function useTithePaid(person: { id: string; fullName: string; tithePaidThisPeriod?: boolean }) {
  const { entries } = useFinance();
  return useMemo(
    () => entries.some((e) => e.status === 'Posted' && e.category === 'Tithes' && e.amount > 0 && e.date.startsWith(THIS_MONTH) && isGiftOf(e, person)) || !!person.tithePaidThisPeriod,
    [entries, person],
  );
}

/** FN13: Treasury view of one member's giving. Every open is logged. */
export function MemberGivingTab({ person }: { person: { id: string; fullName: string; membershipNo?: string } }) {
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const { entries, isLocked, logAudit, pledges, campaigns, receipts } = useFinance();
  const [open, setOpen] = useState<FinanceEntry | null>(null);

  // Branch treasurers see gifts in their own ledger only; HQ Treasury sees all.
  const scope = access?.views.includes('church') ? null : access?.views;
  const gifts = useMemo(
    () => entries.filter((e) => isGiftOf(e, person) && e.status !== 'Pending approval' && (!scope || scope.includes(e.ledgerId))).sort((a, b) => b.date.localeCompare(a.date) || b.recordedAt.localeCompare(a.recordedAt)),
    [entries, person, scope],
  );
  const history = useMemo(() => importedGivingHistory(person.fullName), [person.fullName]);

  useEffect(() => {
    logAudit('View individual giving', `${person.fullName} · Giving tab`, role.personaName);
  }, [person.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const counted = gifts.filter((e) => e.status === 'Posted' && e.date.startsWith(YEAR));
  const yearTotal = counted.reduce((a, e) => a + e.amount, 0) + history.reduce((a, h) => a + h.tithes + h.other, 0);
  const titheIn = (m: string) => counted.filter((e) => e.category === 'Tithes' && e.date.startsWith(m)).reduce((a, e) => a + e.amount, 0) + (history.find((h) => h.month === m)?.tithes ?? 0);
  const elapsed = MONTHS.filter((m) => m <= THIS_MONTH);
  const paidMonths = elapsed.filter((m) => titheIn(m) > 0).length;
  const last = gifts.find((e) => e.status === 'Posted' && e.amount > 0);
  const myPledges = pledges.filter((p) => p.personId === person.id || p.personName === person.fullName).map((p) => ({ p, campaign: campaigns.find((c) => c.id === p.campaignId)?.name ?? '', ...pledgeProgress(p, entries) }));
  const importedTotal = history.reduce((a, h) => a + h.tithes + h.other, 0);
  // Statements cover every ledger, so branch treasurers (who see one ledger) cannot issue them.
  const statement = () => {
    printStatement({
      church: receipts.header,
      member: person.fullName,
      membershipNo: person.membershipNo,
      year: YEAR,
      imported: importedTotal ? fmtGhs(importedTotal) : undefined,
      rows: [...counted].reverse().filter((e) => e.amount > 0).map((e) => ({ date: fmtDate(e.date), category: e.category, method: e.method, amount: fmtGhs(e.amount) })),
      total: fmtGhs(yearTotal),
    });
    logAudit('Export', `${person.fullName} · giving statement ${YEAR}`, role.personaName);
  };

  return (
    <section className="gf-card p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[16px] font-bold text-[#1B2A4E]">
          <Wallet className="h-5 w-5" />
          Giving
        </h3>
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#5C636B]">
          <Lock className="h-3.5 w-3.5" />
          Treasury only · this view is logged
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiTile icon={<HandCoins className="h-5 w-5" />} value={fmtGhs(yearTotal)} label={`${YEAR} total`} />
        <KpiTile icon={<CalendarCheck className="h-5 w-5" />} value={`${paidMonths} of ${elapsed.length}`} label="Months tithe paid" />
        <KpiTile icon={<History className="h-5 w-5" />} value={last ? fmtDate(last.date) : 'None'} label="Last gift" />
      </div>

      <div className="mt-5 rounded-2xl border border-[#DDE0E6] p-4">
        <p className="text-[12.5px] font-bold text-[#1B2A4E]">Tithes by month</p>
        <ol className="mt-3 grid grid-cols-12 gap-1.5" aria-label="Tithe paid by month">
          {MONTHS.map((m) => {
            const amt = titheIn(m);
            const future = m > THIS_MONTH;
            return (
              <li key={m} className="flex flex-col items-center gap-1" title={`${monthLabel(m)}: ${future ? 'not yet' : amt ? fmtGhs(amt) : 'no tithe'}`}>
                <span
                  className={`h-4 w-4 rounded-full ${future ? 'border border-dashed border-[#DDE0E6]' : amt ? 'bg-[#3BA776]' : 'border-2 border-[#E5534B]/50 bg-white'}`}
                  aria-label={`${monthLabel(m)} ${future ? 'not yet' : amt ? 'paid' : 'not paid'}`}
                />
                <span className="text-[10.5px] font-semibold text-[#8A919A]">{monthLabel(m).slice(0, 1)}</span>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-[11.5px] text-[#8A919A]">January to September are monthly totals imported from the paper books. Records from October are individual gifts.</p>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <h4 className="text-[15px] font-bold text-[#1B2A4E]">Gifts</h4>
        <button
          type="button"
          onClick={statement}
          disabled={!!scope}
          title={scope ? 'Statements cover all ledgers and are issued by HQ Treasury' : `Annual statement ${YEAR}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDE0E6] px-3.5 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB] disabled:cursor-not-allowed disabled:text-[#8A919A]"
        >
          <Download className="h-4 w-4" />
          Statement
        </button>
      </div>
      {gifts.length === 0 ? (
        <p className="mt-3 rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#5C636B]">No gifts recorded{scope ? ' in your ledger' : ''} since October.</p>
      ) : (
        <div className="relative mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                <th className="py-2 pr-3">Date</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Method</th>
                <th className="px-3 py-2">Ledger</th>
                <th className="py-2 pl-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {gifts.map((e) => (
                <tr key={e.id} onClick={() => setOpen(e)} className="h-14 cursor-pointer border-t border-[#EEF1F6] hover:bg-[#F7F8FB]">
                  <td className="py-2 pr-3 whitespace-nowrap text-[#363F48]">
                    <span className="inline-flex items-center gap-1">
                      {isLocked(e.ledgerId, e.date) && <Lock className="h-3 w-3 text-[#8A919A]" aria-label={`Week ${weekOf(e.date)} locked`} />}
                      {fmtDate(e.date)}
                    </span>
                  </td>
                  <td className="px-3 font-semibold text-[#1B2A4E]">{e.category}</td>
                  <td className="px-3 text-[#363F48]"><span className="inline-flex items-center gap-1.5"><MethodIcon method={e.method} />{e.method}</span></td>
                  <td className="px-3 whitespace-nowrap text-[#363F48]">{ledgerName(e.ledgerId)}</td>
                  <td className={`py-2 pl-3 text-right font-bold whitespace-nowrap tabular-nums ${e.status !== 'Posted' ? 'text-[#8A919A] line-through' : 'text-[#1B2A4E]'}`}>{fmtGhs(e.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h4 className="mt-6 text-[15px] font-bold text-[#1B2A4E]">Pledges</h4>
      {myPledges.length === 0 ? (
        <p className="mt-3 rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#5C636B]">No pledges on record.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {myPledges.map(({ p, campaign, paid, balance, status }) => {
            const pct = Math.min(100, Math.round((paid / p.amount) * 100));
            return (
              <li key={p.id} className="rounded-2xl border border-[#DDE0E6] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-bold text-[#1B2A4E]">{campaign}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status === 'Behind' ? 'bg-[#E5534B]/12 text-[#B03A33]' : status === 'Completed' ? 'bg-[#2B4373]/10 text-[#2B4373]' : 'bg-[#3BA776]/12 text-[#23704C]'}`}>{status}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EEF1F6]"><div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${pct}%` }} /></div>
                <p className="mt-2 text-[12.5px] text-[#363F48] tabular-nums">{fmtGhs(paid)} of {fmtGhs(p.amount)} · balance {fmtGhs(balance)} · {p.frequency.toLowerCase()} to {fmtDate(p.end)}</p>
              </li>
            );
          })}
        </ul>
      )}
      <EntryDrawer entry={open} onClose={() => setOpen(null)} onDone={() => undefined} />
    </section>
  );
}
