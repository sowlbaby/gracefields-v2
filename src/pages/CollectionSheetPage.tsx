import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Coins, KeyRound, Lock, PenLine, Send, ShieldCheck } from 'lucide-react';
import { SheetStatus } from './CollectionsPage';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, MethodIcon, heroGhostButtonClass, useToast } from '../components/finance/financeUi';
import { financeAccess } from '../components/finance/financeAccess';
import { Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import {
  COUNTERS,
  CollectionSheet,
  DEMO_NOW,
  DENOMINATIONS,
  Method,
  SheetRow,
  UNALLOCATED,
  denominationTotal,
  fmtDate,
  fmtDateTime,
  fmtGhs,
  ledgerName,
  parseGhs,
  sheetTotal,
  weekOf,
} from '../data/financeData';
import { useSettingValue } from '../settings/useProcessRules';
import { useFinanceLists } from '../settings/useProcessRules';

const SHORT: Record<Method, string> = { Cash: 'Cash', MoMo: 'MoMo', POS: 'POS', 'Bank transfer': 'Bank', 'Payment link': 'Link' };
const toText = (p?: number) => (p ? (p / 100).toFixed(2).replace(/\.00$/, '') : '');

export function CollectionSheetPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const { sheets, entries, updateSheet, postSheet, isLocked } = useFinance();
  const sheet = sheets.find((s) => s.id === id);
  const twoCounters = useSettingValue<boolean>('finance.twoCounters', sheet?.ledgerId);
  const { methodsAll: sheetMethods } = useFinanceLists(sheet?.ledgerId);
  const [toast, showToast] = useToast();
  const [confirmPost, setConfirmPost] = useState(false);

  if (!sheet) return <Navigate to="/finance/collections" replace />;
  if (!access || !access.views.some((v) => v === sheet.ledgerId || v === 'church') || access.statusOnly || access.summaryOnly) return <Navigate to="/finance" replace />;

  const ownDesk = access.recordLedger === sheet.ledgerId || (access.countOnly && access.home === sheet.ledgerId);
  const editable = ownDesk && sheet.status === 'Counting' && !sheet.counters.some(Boolean);
  const canPost = access.recordLedger === sheet.ledgerId && !access.countOnly;
  const total = sheetTotal(sheet.grid);
  const cash = sheetTotal(sheet.grid, 'Cash');
  const unallocated = sheetTotal({ [UNALLOCATED]: sheet.grid[UNALLOCATED] });
  const denomTotal = sheet.denominations ? denominationTotal(sheet.denominations) : null;
  const cashMismatch = denomTotal !== null && denomTotal !== cash;
  const linked = entries.filter((e) => e.sheetId === sheet.id);
  const locked = isLocked(sheet.ledgerId, sheet.date);

  const setCell = (row: SheetRow, m: Method, pesewas: number) => {
    const next = { ...sheet.grid, [row]: { ...sheet.grid[row], [m]: pesewas } };
    updateSheet(sheet.id, { grid: next });
  };

  const postBlock =
    sheet.status !== 'Signed' ? (twoCounters ? 'Both counters must sign first' : 'The counter must sign first') : unallocated > 0 ? `Allocate ${fmtGhs(unallocated)} to a category before posting` : locked ? `Week ${weekOf(sheet.date)} is locked` : '';

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Collection sheet"
        chip={sheet.status}
        subtitle={`${sheet.service} · ${fmtDate(sheet.date)} · ${ledgerName(sheet.ledgerId)}`}
        actions={
          <button type="button" onClick={() => navigate('/finance/collections')} className={heroGhostButtonClass}>
            <ArrowLeft className="h-4 w-4" />
            All sheets
          </button>
        }
      />

      {/* Header band */}
      <FinCard className="mt-6">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ['Service', sheet.service],
            ['Date', fmtDate(sheet.date)],
            ['Branch', ledgerName(sheet.ledgerId)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[12px] font-semibold text-[#5C636B]">{k}</dt>
              <dd className="text-[14px] font-bold text-[#1B2A4E]">{v}</dd>
            </div>
          ))}
          <div>
            <dt className="text-[12px] font-semibold text-[#5C636B]">Status</dt>
            <dd className="mt-0.5"><SheetStatus status={sheet.status} /></dd>
          </div>
        </dl>
      </FinCard>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <FinCard
          className="xl:col-span-8"
          title="Amounts by category and method"
          tooltip="Unallocated is money counted but not yet assigned to a category. It must be zero before posting."
          action={<span className="text-[15px] font-bold text-[#1B2A4E] tabular-nums" data-no-count>{fmtGhs(total)}</span>}
        >
          {!editable && sheet.status === 'Counting' && ownDesk && (
            <p className="mb-4 flex items-center gap-2 rounded-xl bg-[#F7F8FB] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#5C636B]">
              <Lock className="h-4 w-4" /> Locked while counters sign. Clear signatures to change amounts.
            </p>
          )}
          <SheetGrid sheet={sheet} editable={editable} onCell={setCell} />
        </FinCard>

        <div className="space-y-6 xl:col-span-4">
          <DenominationsCard sheet={sheet} cash={cash} editable={editable} onChange={(d) => updateSheet(sheet.id, { denominations: d })} />
          <SignOffCard
            sheet={sheet}
            twoCounters={twoCounters}
            ownDesk={ownDesk}
            persona={role.personaName}
            blockReason={total === 0 ? 'Enter the amounts first' : cashMismatch ? 'Cash column must match the denomination count' : ''}
            onSign={(slot, name) => {
              const counters: CollectionSheet['counters'] = [...sheet.counters];
              counters[slot] = { name, at: new Date(Math.max(Date.now(), Date.parse(DEMO_NOW))).toISOString() };
              updateSheet(sheet.id, { counters, status: (twoCounters ? counters.every(Boolean) : counters.some(Boolean)) ? 'Signed' : 'Counting' });
              showToast(`${name} signed`);
            }}
            onClear={() => {
              updateSheet(sheet.id, { counters: [null, null], status: 'Counting' });
              showToast('Signatures cleared. Amounts can be changed again.');
            }}
          />
          {canPost && sheet.status !== 'Posted' && (
            <FinCard title="Post to ledger">
              <p className="text-[12.5px] text-[#5C636B]">Creates one income entry per amount, linked to this service.</p>
              {postBlock && <p className="mt-3 text-[12.5px] font-semibold text-[#8A5A12]">{postBlock}</p>}
              <button type="button" disabled={!!postBlock} onClick={() => setConfirmPost(true)} className={`${primaryButton} mt-4 inline-flex w-full items-center justify-center gap-2`}>
                <Send className="h-4 w-4" />
                Post to ledger
              </button>
            </FinCard>
          )}
          {sheet.status === 'Posted' && (
            <FinCard title="Posted">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-[#246E4C]">
                <CheckCircle2 className="h-4 w-4" />
                {sheet.postedBy}{sheet.postedAt ? ` · ${fmtDateTime(sheet.postedAt)}` : ''}
              </p>
              <p className="mt-2 text-[12.5px] text-[#5C636B]">{linked.length} linked income entries</p>
              {!access.countOnly && (
                <button type="button" onClick={() => navigate(`/finance/income?sheet=${sheet.id}`)} className={`${secondaryButton} mt-4 w-full`}>
                  View entries in the income ledger
                </button>
              )}
            </FinCard>
          )}
        </div>
      </div>

      <Modal
        open={confirmPost}
        onClose={() => setConfirmPost(false)}
        title="Post to ledger?"
        description={`${fmtGhs(total)} from ${sheet.service} goes into ${ledgerName(sheet.ledgerId)}. Posted entries can only be corrected by reversal.`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmPost(false)} className={ghostButton}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                const n = postSheet(sheet.id, role.personaName);
                setConfirmPost(false);
                showToast(`Posted ${n} entries · ${fmtGhs(total)}`);
              }}
              className={primaryButton}
            >
              Post {fmtGhs(total)}
            </button>
          </div>
        }
      >
        <ul className="space-y-1.5 text-[13px]">
          {sheetMethods.map((m) => {
            const v = sheetTotal(sheet.grid, m);
            return v ? (
              <li key={m} className="flex justify-between"><span className="text-[#5C636B]">{m}</span><span className="font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(v)}</span></li>
            ) : null;
          })}
        </ul>
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}

/* ---------------- grid ---------------- */

function CellInput({ value, onCommit, label, disabled }: { value?: number; onCommit: (p: number) => void; label: string; disabled: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? toText(value);
  const bad = draft !== null && draft.trim() !== '' && parseGhs(draft) === null;
  if (disabled) return <span className="block px-2 text-right tabular-nums text-[#363F48]">{value ? fmtGhs(value).replace('GHS ', '') : '—'}</span>;
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        setDraft(e.target.value);
        const p = e.target.value.trim() === '' ? 0 : parseGhs(e.target.value);
        if (p !== null) onCommit(p);
      }}
      onBlur={() => !bad && setDraft(null)}
      placeholder="0"
      className={`h-10 w-full min-w-0 rounded-lg border bg-white px-2 text-right text-[13px] tabular-nums outline-none focus:border-[#2B4373] focus:ring-2 focus:ring-[#2B4373]/15 ${bad ? 'border-[#E5534B]' : 'border-[#DDE0E6]'}`}
    />
  );
}

/** Columns are the ledger's payment methods and rows the income categories from Settings, plus anything already entered on this sheet. */
function useSheetLists(sheet: CollectionSheet) {
  const { income, methods } = useFinanceLists(sheet.ledgerId);
  const used = Object.entries(sheet.grid).filter(([, v]) => v && Object.values(v).some(Boolean));
  return {
    methods: [...new Set([...methods, ...used.flatMap(([, v]) => Object.keys(v!).filter((m) => v![m]))])],
    rows: [...new Set([...income, ...used.map(([r]) => r).filter((r) => r !== UNALLOCATED), UNALLOCATED])] as SheetRow[],
  };
}

function SheetGrid({ sheet, editable, onCell }: { sheet: CollectionSheet; editable: boolean; onCell: (r: SheetRow, m: Method, p: number) => void }) {
  const { methods, rows } = useSheetLists(sheet);
  const rowTotal = (r: SheetRow) => methods.reduce((a, m) => a + (sheet.grid[r]?.[m] ?? 0), 0);
  return (
    <>
      {/* Desktop and tablet: the full grid */}
      <div className="relative -mx-6 hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] text-[13px]">
          <thead>
            <tr className="bg-[#F7F8FB] text-[12px] font-bold text-[#5C636B]">
              <th className="px-6 py-2.5 text-left">Category</th>
              {methods.map((m) => (
                <th key={m} className="px-1.5 py-2.5 text-right">
                  <span className="inline-flex items-center gap-1"><MethodIcon method={m} className="h-3.5 w-3.5" />{SHORT[m] ?? m}</span>
                </th>
              ))}
              <th className="px-6 py-2.5 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r} className={`border-t border-[#EEF1F6] ${r === UNALLOCATED ? 'bg-[#FBF7EF]' : ''}`}>
                <td className="h-14 px-6 font-semibold whitespace-nowrap text-[#1B2A4E]">{r === 'Missions/outreaches/crusades' ? 'Missions' : r}</td>
                {methods.map((m) => (
                  <td key={m} className="w-[104px] px-1.5">
                    <CellInput value={sheet.grid[r]?.[m]} onCommit={(p) => onCell(r, m, p)} label={`${r} ${m}`} disabled={!editable} />
                  </td>
                ))}
                <td className="px-6 text-right font-bold whitespace-nowrap text-[#1B2A4E] tabular-nums">{fmtGhs(rowTotal(r))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="h-14 border-t-2 border-[#1B2A4E]/20 font-bold text-[#1B2A4E]">
              <td className="px-6">Total</td>
              {methods.map((m) => (
                <td key={m} className="px-2 text-right tabular-nums">{fmtGhs(sheetTotal(sheet.grid, m)).replace('GHS ', '')}</td>
              ))}
              <td className="px-6 text-right whitespace-nowrap tabular-nums">{fmtGhs(sheetTotal(sheet.grid))}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Phone: one card per category */}
      <ul className="space-y-3 md:hidden">
        {rows.map((r) => (
          <li key={r} className={`rounded-xl border border-[#DDE0E6] p-3.5 ${r === UNALLOCATED ? 'bg-[#FBF7EF]' : ''}`}>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[13.5px] font-bold text-[#1B2A4E]">{r}</span>
              <span className="text-[13px] font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(rowTotal(r))}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {methods.map((m) => (
                <label key={m} className="text-[11.5px] font-semibold text-[#5C636B]">
                  {SHORT[m] ?? m}
                  <CellInput value={sheet.grid[r]?.[m]} onCommit={(p) => onCell(r, m, p)} label={`${r} ${m} (mobile)`} disabled={!editable} />
                </label>
              ))}
            </div>
          </li>
        ))}
        <li className="flex items-center justify-between rounded-xl bg-[#1B2A4E] px-4 py-3 text-white">
          <span className="text-[13px] font-bold">Total</span>
          <span className="text-[15px] font-bold tabular-nums" data-no-count>{fmtGhs(sheetTotal(sheet.grid))}</span>
        </li>
      </ul>
    </>
  );
}

/* ---------------- denominations ---------------- */

function DenominationsCard({ sheet, cash, editable, onChange }: { sheet: CollectionSheet; cash: number; editable: boolean; onChange: (d: CollectionSheet['denominations']) => void }) {
  const d = sheet.denominations;
  const counted = d ? denominationTotal(d) : 0;
  const diff = counted - cash;
  return (
    <FinCard
      title={<span className="flex items-center gap-2"><Coins className="h-4 w-4 text-[#2B4373]" />Cash denominations</span>}
      action={
        editable && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-[#363F48]">
            <input type="checkbox" checked={!!d} onChange={(e) => onChange(e.target.checked ? { notes: {}, coins: 0 } : undefined)} className="h-4 w-4 accent-[#2B4373]" />
            Count notes
          </label>
        )
      }
    >
      {!d ? (
        <p className="text-[12.5px] text-[#5C636B]">Optional. Count notes to check the cash column.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {DENOMINATIONS.map((v) => (
              <label key={v} className="text-[11.5px] font-semibold text-[#5C636B]">
                GHS {v}
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={!editable}
                  value={d.notes[v] ?? ''}
                  onChange={(e) => onChange({ ...d, notes: { ...d.notes, [v]: Math.max(0, Math.floor(Number(e.target.value) || 0)) } })}
                  placeholder="0"
                  aria-label={`GHS ${v} notes`}
                  className="mt-0.5 h-10 w-full rounded-lg border border-[#DDE0E6] px-2 text-right text-[13px] tabular-nums disabled:bg-[#F7F8FB]"
                />
              </label>
            ))}
            <label className="text-[11.5px] font-semibold text-[#5C636B]">
              Coins (GHS)
              <input
                inputMode="decimal"
                disabled={!editable}
                value={d.coins ? toText(d.coins) : ''}
                onChange={(e) => onChange({ ...d, coins: parseGhs(e.target.value) ?? 0 })}
                placeholder="0"
                aria-label="Coins amount"
                className="mt-0.5 h-10 w-full rounded-lg border border-[#DDE0E6] px-2 text-right text-[13px] tabular-nums disabled:bg-[#F7F8FB]"
              />
            </label>
          </div>
          <div className="mt-4 space-y-1.5 border-t border-[#EEF1F6] pt-3 text-[13px]">
            <div className="flex justify-between"><span className="text-[#5C636B]">Counted</span><span className="font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(counted)}</span></div>
            <div className="flex justify-between"><span className="text-[#5C636B]">Cash column</span><span className="font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(cash)}</span></div>
          </div>
          {diff !== 0 ? (
            <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-[#F0A23B]/12 px-3 py-2 text-[12px] font-semibold text-[#8A5A12]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {diff > 0 ? `${fmtGhs(diff)} more counted than entered` : `${fmtGhs(-diff)} short of the cash column`}
            </p>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-[12px] font-semibold text-[#246E4C]"><CheckCircle2 className="h-4 w-4" />Matches the cash column</p>
          )}
        </>
      )}
    </FinCard>
  );
}

/* ---------------- sign off ---------------- */

function SignOffCard({
  sheet,
  twoCounters,
  ownDesk,
  persona,
  blockReason,
  onSign,
  onClear,
}: {
  sheet: CollectionSheet;
  twoCounters: boolean;
  ownDesk: boolean;
  persona: string;
  blockReason: string;
  onSign: (slot: 0 | 1, name: string) => void;
  onClear: () => void;
}) {
  const crew = COUNTERS[sheet.ledgerId];
  const hint = useMemo(() => crew.map((c) => `${c.name}: ${c.pin}`).join(' · '), [crew]);
  return (
    <FinCard title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#2B4373]" />Counter sign-off</span>} tooltip={`${twoCounters ? 'Two different counters must sign' : 'One counter signs'} with their PIN (Settings > Finance > Two counter rule). Sample PINs: ${hint}`}>
      <div className="space-y-4">
        {(twoCounters ? ([0, 1] as const) : ([0] as const)).map((slot) => (
          <CounterSlot
            key={slot}
            slot={slot}
            sheet={sheet}
            ownDesk={ownDesk}
            persona={persona}
            other={sheet.counters[slot === 0 ? 1 : 0]?.name}
            blockReason={blockReason}
            onSign={(name) => onSign(slot, name)}
          />
        ))}
      </div>
      {ownDesk && sheet.status !== 'Posted' && sheet.counters.some(Boolean) && (
        <button type="button" onClick={onClear} className="mt-4 text-[12.5px] font-bold text-[#2B4373] hover:underline">
          Clear signatures to edit
        </button>
      )}
    </FinCard>
  );
}

function CounterSlot({ slot, sheet, ownDesk, persona, other, blockReason, onSign }: { slot: 0 | 1; sheet: CollectionSheet; ownDesk: boolean; persona: string; other?: string; blockReason: string; onSign: (name: string) => void }) {
  const crew = COUNTERS[sheet.ledgerId];
  const signed = sheet.counters[slot];
  const [name, setName] = useState(() => (slot === 0 && crew.some((c) => c.name === persona) ? persona : ''));
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (signed) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-[#3BA776]/8 px-3.5 py-3">
        <PenLine className="h-4 w-4 text-[#246E4C]" />
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-[#1B2A4E]">Counter {slot + 1}: {signed.name}</p>
          <p className="text-[11.5px] text-[#5C636B]">Signed {fmtDateTime(signed.at)}</p>
        </div>
      </div>
    );
  }
  if (!ownDesk || sheet.status === 'Posted') return <p className="text-[12.5px] text-[#5C636B]">Counter {slot + 1}: not signed</p>;

  const sign = () => {
    const c = crew.find((x) => x.name === name);
    if (!c) return setError('Pick a counter');
    if (name === other) return setError('Choose a different counter from Counter ' + (slot === 0 ? 2 : 1));
    if (blockReason) return setError(blockReason);
    if (pin !== c.pin) return setError('Wrong PIN');
    setError('');
    setPin('');
    onSign(name);
  };

  return (
    <div className="rounded-xl border border-[#DDE0E6] p-3.5">
      <label htmlFor={`counter-${slot}`} className={labelClass}>Counter {slot + 1}</label>
      <select id={`counter-${slot}`} value={name} onChange={(e) => setName(e.target.value)} className={inputClass}>
        <option value="">Choose counter</option>
        {crew.map((c) => (
          <option key={c.name} disabled={c.name === other}>{c.name}</option>
        ))}
      </select>
      <div className="mt-2 flex gap-2">
        <div className="relative flex-1">
          <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && sign()}
            placeholder="PIN"
            aria-label={`Counter ${slot + 1} PIN`}
            className={`${inputClass} pl-9 tracking-[0.3em]`}
          />
        </div>
        <button type="button" onClick={sign} className="h-11 shrink-0 rounded-full bg-[#1B2A4E] px-4 text-[13px] font-bold text-white">Sign</button>
      </div>
      {error && <p className="mt-1.5 text-[12px] font-semibold text-[#B03A33]">{error}</p>}
    </div>
  );
}
