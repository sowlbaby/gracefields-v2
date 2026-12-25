import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Clock, Plus, Wallet } from 'lucide-react';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { RecordTransferDrawer } from '../components/finance/RecordTransferDrawer';
import { financeRole } from '../components/finance/financeAccess';
import { AmountInput, ghostButton, labelClass, primaryButton } from '../components/finance/financeForm';
import { FinanceHeroCard, KpiTile, LedgerChip, LevelSwitcher, heroGhostButtonClass, heroPrimaryButtonClass, useToast } from '../components/finance/financeUi';
import { useFinanceLevel } from '../components/finance/useFinanceLevel';
import { EmptyState, Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { FINANCE_RULES, DEMO_TODAY, Transfer, fmtDate, fmtGhs, ledgerName, monthLabel, parseGhs, transferFlag } from '../data/financeData';

export function FlagPill({ t }: { t: Transfer }) {
  const f = transferFlag(t);
  const map = {
    ok: ['Confirmed', 'bg-[#3BA776]/12 text-[#246E4C]'],
    pending: ['Awaiting confirmation', 'bg-[#F0A23B]/15 text-[#8A5A12]'],
    mismatch: ['Amount mismatch', 'bg-[#E5534B]/12 text-[#B03A33]'],
    overdue: [`Not confirmed in ${FINANCE_RULES.transferFlagDays} days`, 'bg-[#E5534B]/12 text-[#B03A33]'],
  } as const;
  const [label, cls] = map[f];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>
      {(f === 'mismatch' || f === 'overdue') && <AlertTriangle className="h-3 w-3" />}
      {label}
    </span>
  );
}

type Tab = 'Outgoing' | 'Incoming' | 'Unconfirmed' | 'History' | 'All';
const MONTH = DEMO_TODAY.slice(0, 7);

export function FinanceTransfersPage() {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { access, view, setView } = useFinanceLevel();
  const { transfers, confirmTransfer } = useFinance();
  const [tab, setTab] = useState<Tab | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [confirming, setConfirming] = useState<Transfer | null>(null);
  const [received, setReceived] = useState('');
  const [toast, showToast] = useToast();
  const church = view === 'church';
  const tabs: Tab[] = church ? ['Unconfirmed', 'History', 'All'] : ['Outgoing', 'Incoming', 'Unconfirmed', 'History'];
  const activeTab = tab && tabs.includes(tab) ? tab : tabs[0];

  const mine = useMemo(() => transfers.filter((t) => church || t.from === view || t.to === view).sort((a, b) => b.sentAt.localeCompare(a.sentAt)), [transfers, church, view]);
  if (!access || access.countOnly || access.summaryOnly || access.statusOnly || financeRole(roleId).isHeadAdmin) return <Navigate to="/finance" replace />;

  const test: Record<Tab, (t: Transfer) => boolean> = {
    Outgoing: (t) => t.from === view,
    Incoming: (t) => t.to === view,
    Unconfirmed: (t) => t.status === 'Pending' || transferFlag(t) === 'mismatch',
    History: (t) => t.status === 'Confirmed',
    All: () => true,
  };
  const rows = mine.filter(test[activeTab]);
  const thisMonth = mine.filter((t) => t.sentAt.startsWith(MONTH));
  const total = (l: Transfer[], confirmed = false) => l.reduce((a, t) => a + (confirmed ? t.confirmedAmount ?? 0 : t.amount), 0);
  const canSend = !!access.recordLedger && (view === access.recordLedger || (church && access.recordLedger === 'hq'));
  const canConfirm = (t: Transfer) => t.status === 'Pending' && access.recordLedger === t.to;
  const flags = mine.filter((t) => ['mismatch', 'overdue'].includes(transferFlag(t)));

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Transfers"
        chip={`${mine.length} transfers`}
        subtitle="Remittances to HQ and disbursements to branches. Excluded from income, expenses and church totals."
        tooltip={`The sending ledger records the transfer. The receiving ledger confirms it. A different amount, or no confirmation within ${FINANCE_RULES.transferFlagDays} days, is flagged red on both sides.`}
        toolbar={access.views.length > 1 ? <LevelSwitcher views={access.views} value={view} onChange={setView} /> : <LedgerChip v={view} />}
        actions={
          <>
            <button type="button" onClick={() => navigate('/finance/remittances')} className={heroGhostButtonClass}>
              <Wallet className="h-4 w-4" />
              Remittance schedule
            </button>
            {canSend && (
              <button type="button" onClick={() => setDrawer(true)} className={heroPrimaryButtonClass}>
                <Plus className="h-4 w-4" strokeWidth={2.6} />
                Record transfer
              </button>
            )}
          </>
        }
        overlapBelow
      />

      <div className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        <KpiTile float icon={<ArrowUpRight className="h-5 w-5" />} value={fmtGhs(total(church ? thisMonth : thisMonth.filter((t) => t.from === view)))} label={church ? 'Sent this month' : 'Sent this month'} />
        <KpiTile float icon={<ArrowDownLeft className="h-5 w-5" />} value={fmtGhs(total(church ? thisMonth : thisMonth.filter((t) => t.to === view), true))} label="Confirmed received" />
        <KpiTile float icon={<Clock className="h-5 w-5" />} value={String(mine.filter((t) => t.status === 'Pending').length)} label="Awaiting confirmation" />
        <KpiTile float icon={<AlertTriangle className="h-5 w-5" />} value={String(flags.length)} label="Red flags" />
      </div>

      {flags.map((t) => (
        <p key={t.id} className="mt-4 flex items-start gap-2 rounded-2xl bg-[#E5534B]/10 px-4 py-3 text-[12.5px] font-semibold text-[#B03A33]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {ledgerName(t.from)} → {ledgerName(t.to)}: {transferFlag(t) === 'mismatch' ? `sent ${fmtGhs(t.amount)}, confirmed ${fmtGhs(t.confirmedAmount ?? 0)}` : `sent ${fmtDate(t.sentAt.slice(0, 10))}, not confirmed after 7 days`}
        </p>
      ))}

      <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Transfer list">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={activeTab === t}
            onClick={() => setTab(t)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${activeTab === t ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}
          >
            {t}
            <span className={`text-[11.5px] ${activeTab === t ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>{mine.filter(test[t]).length}</span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {rows.length === 0 ? (
          <EmptyState icon={<ArrowLeftRight className="h-6 w-6" />} title="No transfers here" description="Transfers you send or receive appear in these tabs." />
        ) : (
          <div className="relative overflow-x-auto rounded-2xl border border-[#DDE0E6] bg-white">
            <table className="w-full min-w-[1000px] text-[13px]">
              <thead>
                <tr className="bg-[#F7F8FB] text-left text-[12px] font-bold text-[#5C636B]">
                  <th className="px-5 py-3">Sent</th>
                  <th className="px-3 py-3">From → To</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Period</th>
                  <th className="px-3 py-3">Reference</th>
                  <th className="px-3 py-3 text-right">Sent</th>
                  <th className="px-3 py-3 text-right">Confirmed</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="h-14 border-t border-[#EEF1F6]">
                    <td className="px-5 whitespace-nowrap text-[#363F48]">{fmtDate(t.sentAt.slice(0, 10))}</td>
                    <td className="px-3 font-semibold whitespace-nowrap text-[#1B2A4E]">{ledgerName(t.from)} → {ledgerName(t.to)}</td>
                    <td className="px-3 text-[#363F48]">{t.type}</td>
                    <td className="px-3 whitespace-nowrap text-[#363F48]">{monthLabel(t.period)}</td>
                    <td className="px-3 text-[#5C636B] tabular-nums">{t.reference}</td>
                    <td className="px-3 text-right font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{fmtGhs(t.amount)}</td>
                    <td className="px-3 text-right whitespace-nowrap text-[#363F48] tabular-nums">{t.confirmedAmount !== undefined ? fmtGhs(t.confirmedAmount) : '—'}</td>
                    <td className="px-3"><FlagPill t={t} /></td>
                    <td className="px-5 text-right">
                      {canConfirm(t) && (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirming(t);
                            setReceived((t.amount / 100).toFixed(2));
                          }}
                          className="h-9 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold whitespace-nowrap text-[#1B2A4E] hover:bg-[#96BC2F]"
                        >
                          Confirm receipt
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {access.recordLedger && <RecordTransferDrawer open={drawer} onClose={() => setDrawer(false)} from={access.recordLedger} by={role.personaName} onSaved={showToast} />}

      <Modal
        open={!!confirming}
        onClose={() => setConfirming(null)}
        title="Confirm receipt"
        description={confirming ? `${confirming.type} from ${ledgerName(confirming.from)} · ${confirming.reference}` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirming(null)} className={ghostButton}>Cancel</button>
            <button
              type="button"
              disabled={!parseGhs(received)}
              onClick={() => {
                if (!confirming) return;
                const amount = parseGhs(received)!;
                confirmTransfer(confirming.id, amount, role.personaName);
                showToast(amount === confirming.amount ? 'Receipt confirmed · entry posted' : 'Confirmed with a different amount · flagged on both sides');
                setConfirming(null);
              }}
              className={primaryButton}
            >
              Confirm and post
            </button>
          </div>
        }
      >
        {confirming && (
          <>
            <p className="mb-3 text-[13px] text-[#5C636B]">Sent: <span className="font-bold text-[#1B2A4E]">{fmtGhs(confirming.amount)}</span></p>
            <label htmlFor="tr-received" className={labelClass}>Amount received</label>
            <AmountInput id="tr-received" value={received} onChange={setReceived} />
            {parseGhs(received) !== null && parseGhs(received) !== confirming.amount && (
              <p role="alert" className="mt-2 flex items-start gap-2 rounded-xl bg-[#E5534B]/10 px-3 py-2 text-[12px] font-semibold text-[#B03A33]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                Different from the amount sent. It will be flagged as a mismatch on both ledgers.
              </p>
            )}
          </>
        )}
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}
