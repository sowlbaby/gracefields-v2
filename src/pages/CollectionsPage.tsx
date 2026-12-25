import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ChevronRight, ClipboardList, Hourglass, Plus, Search, Send, Wallet } from 'lucide-react';
import { ghostButton, inputClass, labelClass, primaryButton } from '../components/finance/financeForm';
import { FinanceHeroCard, KpiTile, LedgerChip, LevelSwitcher, heroPrimaryButtonClass } from '../components/finance/financeUi';
import { useFinanceLevel } from '../components/finance/useFinanceLevel';
import { EmptyState, Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { CURRENT_WEEK, CollectionSheet, DEMO_TODAY, LedgerId, SERVICE_OPTIONS, fmtDate, fmtGhs, ledgerName, sheetTotal, weekOf } from '../data/financeData';
import { useSettingValue } from '../settings/useProcessRules';

const STATUS_STYLE: Record<CollectionSheet['status'], string> = {
  Counting: 'bg-[#F0A23B]/15 text-[#8A5A12]',
  Signed: 'bg-[#2B4373]/10 text-[#2B4373]',
  Posted: 'bg-[#3BA776]/12 text-[#246E4C]',
};
export function SheetStatus({ status }: { status: CollectionSheet['status'] }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${STATUS_STYLE[status]}`}>{status}</span>;
}

const TABS = ['All', 'Counting', 'Signed', 'Posted'] as const;
const PAGE = 25;

export function CollectionsPage() {
  const navigate = useNavigate();
  const { role } = useAuthRole();
  const { access, view, setView } = useFinanceLevel();
  const { sheets, createSheet, isLocked } = useFinance();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<(typeof TABS)[number]>('All');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [creating, setCreating] = useState(false);
  const [service, setService] = useState(SERVICE_OPTIONS[0]);
  const [date, setDate] = useState(DEMO_TODAY);

  // Church wide is not a ledger, so sheets always belong to one location.
  const views = (access?.views ?? []).filter((v) => v !== 'church');
  const ledger = (view === 'church' ? views[0] : view) as LedgerId | undefined;
  const twoCounters = useSettingValue<boolean>('finance.twoCounters', ledger);
  const canCreate = !!access && (access.countOnly || access.recordLedger === ledger);

  useEffect(() => {
    if (params.get('new') === '1') {
      if (canCreate) setCreating(true);
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams, canCreate]);

  const mine = useMemo(() => sheets.filter((s) => s.ledgerId === ledger), [sheets, ledger]);
  const q = query.trim().toLowerCase();
  const shown = mine.filter((s) => (tab === 'All' || s.status === tab) && (!q || s.service.toLowerCase().includes(q) || fmtDate(s.date).toLowerCase().includes(q)));
  const thisWeek = mine.filter((s) => weekOf(s.date) === CURRENT_WEEK && s.status === 'Posted');

  if (!access || !ledger || access.statusOnly || access.summaryOnly) {
    return (
      <div className="space-y-6 pb-10">
        <FinanceHeroCard title="Collection sheets" subtitle="Service collections counted and signed by two counters" />
        <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="Not available for your role" description="Collection sheets are for Treasury and counters." />
      </div>
    );
  }

  const create = () => {
    const id = createSheet({ ledgerId: ledger, service, date, createdBy: role.personaName });
    setCreating(false);
    navigate(`/finance/collections/${id}`);
  };
  const dateError = date > DEMO_TODAY ? 'Date cannot be in the future' : isLocked(ledger, date) ? `Week ${weekOf(date)} is locked` : '';
  const clash = mine.find((s) => s.service === service && s.date === date);

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Collection sheets"
        chip={`${mine.length} sheets`}
        subtitle={`${ledgerName(ledger)} · ${twoCounters ? 'two counters sign' : 'a counter signs'} before anything posts to the ledger`}
        tooltip="F1: counters enter amounts, check the cash against the denominations, both sign with their PIN, then Treasury posts."
        toolbar={views.length > 1 ? <LevelSwitcher views={views} value={ledger} onChange={setView} /> : <LedgerChip v={ledger} />}
        actions={
          canCreate && (
            <button type="button" onClick={() => setCreating(true)} className={heroPrimaryButtonClass}>
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              New collection sheet
            </button>
          )
        }
        overlapBelow
      />

      <div className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        <KpiTile float icon={<Hourglass className="h-5 w-5" />} value={String(mine.filter((s) => s.status === 'Counting').length)} label="Being counted" />
        <KpiTile float icon={<Send className="h-5 w-5" />} value={String(mine.filter((s) => s.status === 'Signed').length)} label="Signed, waiting to post" />
        <KpiTile float icon={<CheckCircle2 className="h-5 w-5" />} value={String(thisWeek.length)} label="Posted this week" />
        <KpiTile float icon={<Wallet className="h-5 w-5" />} value={fmtGhs(thisWeek.reduce((a, s) => a + sheetTotal(s.grid), 0))} label="Collected this week" />
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sheet status">
          {TABS.map((t) => {
            const n = t === 'All' ? mine.length : mine.filter((s) => s.status === t).length;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${tab === t ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}
              >
                {t}
                <span className={`text-[11.5px] ${tab === t ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>{n}</span>
              </button>
            );
          })}
        </div>
        <label className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search service or date" aria-label="Search sheets" className="h-10 w-full rounded-full border border-[#DDE0E6] bg-white pr-4 pl-10 text-[13px] outline-none focus:border-[#2B4373]" />
        </label>
      </div>

      {shown.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No sheets here" description="Start a collection sheet after the offering is taken." />
        </div>
      ) : (
        <div className="relative mt-6 overflow-x-auto rounded-2xl border border-[#DDE0E6] bg-white">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead>
              <tr className="bg-[#F7F8FB] text-left text-[12px] font-bold text-[#5C636B]">
                <th className="px-5 py-3">Date</th>
                <th className="px-3 py-3">Service</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Counters</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-5 py-3"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, limit).map((s) => (
                <tr key={s.id} onClick={() => navigate(`/finance/collections/${s.id}`)} className="h-14 cursor-pointer border-t border-[#EEF1F6] hover:bg-[#F7F8FB]">
                  <td className="px-5 whitespace-nowrap text-[#363F48]">{fmtDate(s.date)}</td>
                  <td className="px-3 font-semibold text-[#1B2A4E]">{s.service}</td>
                  <td className="px-3"><SheetStatus status={s.status} /></td>
                  <td className="px-3 text-[#5C636B]">{s.counters.filter(Boolean).length} of {twoCounters ? 2 : 1} signed</td>
                  <td className="px-3 text-right font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(sheetTotal(s.grid))}</td>
                  <td className="px-5 text-right"><ChevronRight className="ml-auto h-4 w-4 text-[#8A919A]" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length > limit && (
            <div className="border-t border-[#EEF1F6] p-3 text-center">
              <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="text-[13px] font-bold text-[#2B4373] hover:underline">
                Show more ({shown.length - limit} left)
              </button>
            </div>
          )}
        </div>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New collection sheet"
        description={ledgerName(ledger)}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className={ghostButton}>Cancel</button>
            <button type="button" disabled={!!dateError || !!clash} onClick={create} className={primaryButton}>Start counting</button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="ns-service" className={labelClass}>Service</label>
            <select id="ns-service" value={service} onChange={(e) => setService(e.target.value)} className={inputClass}>
              {SERVICE_OPTIONS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ns-date" className={labelClass}>Date</label>
            <input id="ns-date" type="date" max={DEMO_TODAY} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            {dateError && <p className="mt-1 text-[12px] font-semibold text-[#B03A33]">{dateError}</p>}
            {clash && (
              <p className="mt-1 text-[12px] font-semibold text-[#8A5A12]">
                A sheet for this service already exists.{' '}
                <button type="button" onClick={() => navigate(`/finance/collections/${clash.id}`)} className="underline">Open it</button>
              </p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
