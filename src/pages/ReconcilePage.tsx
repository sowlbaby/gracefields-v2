import { ReactNode, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, CircleDashed, FileSpreadsheet, Link2, Plus, Upload } from 'lucide-react';
import { Modal } from '../components/ui';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { financeAccess, financeRole } from '../components/finance/financeAccess';
import { ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, HeroPhaseChip, useToast } from '../components/finance/financeUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import {
  ACCOUNTS,
  ACCOUNT_METHODS,
  Account,
  DEMO_TODAY,
  FinanceEntry,
  LEDGERS,
  LedgerId,
  MONTHS,
  StatementLine,
  fmtDate,
  fmtGhs,
  ledgerName,
  monthLabel,
  sampleStatement,
  statementCsv,
  weeksOfMonth,
  weekEnded,
} from '../data/financeData';

const STEPS = ['Account', 'Statement', 'Columns', 'Auto match', 'Manual match', 'Unmatched', 'Summary'];
const REASONS = ['Timing: clears next month', 'Bank or MoMo charge', 'Unidentified deposit', 'Amount difference', 'Recorded in the wrong account', 'Other'];
const FIELDS = ['date', 'description', 'reference', 'amount'] as const;
type Field = (typeof FIELDS)[number];

/** Months that have ended can be reconciled. */
const ENDED = MONTHS.filter((m) => weekEnded(weeksOfMonth(m).slice(-1)[0]));

const signed = (e: FinanceEntry) => (e.type === 'Expense' || (e.type === 'Transfer' && e.direction === 'out') ? -e.amount : e.amount);
const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;

/** Small CSV reader: handles quoted fields with commas. */
function parseCsv(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((line) => {
      const out: string[] = [];
      let cur = '';
      let quoted = false;
      for (const ch of line) {
        if (ch === '"') quoted = !quoted;
        else if (ch === ',' && !quoted) {
          out.push(cur.trim());
          cur = '';
        } else cur += ch;
      }
      out.push(cur.trim());
      return out;
    });
}
const guess = (headers: string[], f: Field) =>
  Math.max(0, headers.findIndex((h) => ({ date: /date/i, description: /narr|desc|detail|particular/i, reference: /ref/i, amount: /amount|value|credit/i })[f].test(h)));

/** FN16: statement upload, column mapping, auto and manual matching, reasons, then Mark reconciled. */
export function ReconcilePage() {
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const { reconciliations, entries, isLocked } = useFinance();
  const [wizard, setWizard] = useState<{ account: Account; month: string } | null>(null);
  const [toast, showToast] = useToast();
  if (!access || access.countOnly || access.statusOnly || access.summaryOnly || access.consolidatedOnly || access.requisitionsOnly || financeRole(roleId).isHeadAdmin) return <Navigate to="/finance" replace />;

  const ledgers = LEDGERS.filter((l) => access.views.includes(l.id));
  // Each treasurer reconciles their own ledger's accounts; HQ finance reconciles HQ Central.
  const canRun = (l: LedgerId) => access.recordLedger === l;

  if (wizard) return <Wizard {...wizard} by={role.personaName} entries={entries} isLocked={isLocked} onExit={(msg) => { setWizard(null); if (msg) showToast(msg); }} />;

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Reconciliation"
        status={<HeroPhaseChip phase={2} />}
        subtitle="Match each MoMo wallet, POS merchant and bank account to its statement every month. A month closes only when all three are reconciled."
        tooltip="Cash is counted on the collection sheet, so it is not reconciled here."
      />
      <FinCard className="mt-6" title="Status by account and month">
        <div className="relative -mx-6 overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="text-left text-[12px] font-bold text-[#5C636B]">
                <th className="px-6 py-2">Ledger · account</th>
                {ENDED.map((m) => <th key={m} className="px-3 py-2">{monthLabel(m)}</th>)}
              </tr>
            </thead>
            <tbody>
              {ledgers.flatMap((l) =>
                ACCOUNTS.filter((a) => a.ledgerId === l.id).map((a, i) => (
                  <tr key={a.id} className={`h-14 ${i === 0 ? 'border-t-2 border-[#DDE0E6]' : 'border-t border-[#EEF1F6]'}`}>
                    <td className="px-6">
                      {i === 0 && <p className="text-[12px] font-bold text-[#1B2A4E]">{l.name}</p>}
                      <p className="text-[12.5px] text-[#363F48]">{a.kind} <span className="text-[#8A919A]">{a.masked}</span></p>
                    </td>
                    {ENDED.map((m) => {
                      const r = reconciliations[`${a.id}|${m}`];
                      const done = r?.status === 'Reconciled';
                      return (
                        <td key={m} className="px-3">
                          {done ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#3BA776]/12 px-2 py-0.5 text-[11px] font-bold text-[#23704C]" title={r.by ? `By ${r.by}` : undefined}>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Reconciled
                            </span>
                          ) : canRun(l.id) ? (
                            <button type="button" onClick={() => setWizard({ account: a, month: m })} className="inline-flex h-8 items-center gap-1 rounded-full bg-[#A6CE39] px-3 text-[12px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">
                              Reconcile
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0A23B]/15 px-2 py-0.5 text-[11px] font-bold text-[#8A5A12]">
                              <CircleDashed className="h-3.5 w-3.5" />
                              Not started
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
        {ENDED.length < MONTHS.length && <p className="mt-4 text-[12px] text-[#8A919A]">{monthLabel(MONTHS[MONTHS.length - 1])} can be reconciled once the month has ended and statements are out.</p>}
      </FinCard>
      <FinanceToast message={toast} />
    </div>
  );
}

interface LedgerLine {
  id: string;
  date: string;
  label: string;
  amount: number;
}

function Wizard({ account, month, by, entries, isLocked, onExit }: { account: Account; month: string; by: string; entries: FinanceEntry[]; isLocked: (l: LedgerId, d: string) => boolean; onExit: (msg?: string) => void }) {
  const { addEntry, saveReconciliation } = useFinance();
  const [step, setStep] = useState(1);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<string[][]>([]);
  const [error, setError] = useState('');
  const [map, setMap] = useState<Record<Field, number>>({ date: 0, description: 1, reference: 2, amount: 3 });
  const [pairs, setPairs] = useState<Record<string, string>>({}); // statement line id -> ledger line id
  const [auto, setAuto] = useState<Set<string>>(new Set());
  const [created, setCreated] = useState<Record<string, string>>({}); // statement line id -> note
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [pickS, setPickS] = useState<string | null>(null);
  const [pickL, setPickL] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ledgerLines: LedgerLine[] = useMemo(
    () =>
      entries
        .filter((e) => e.ledgerId === account.ledgerId && e.status === 'Posted' && ACCOUNT_METHODS[account.kind].includes(e.method) && e.date.startsWith(month) && e.amount > 0)
        .map((e) => ({ id: e.id, date: e.date, label: e.giverName ?? e.payee ?? (e.anonymous ? 'Anonymous' : e.category), amount: signed(e) }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [entries, account, month],
  );
  const refOf = useMemo(() => new Map(entries.map((e) => [e.id, e.reference ?? ''])), [entries]);

  const statement: StatementLine[] = useMemo(() => {
    if (rows.length < 2) return [];
    return rows
      .slice(1)
      .map((r, i) => ({ id: `s${i}`, date: (r[map.date] ?? '').slice(0, 10), description: r[map.description] ?? '', reference: r[map.reference] ?? '', amount: Math.round(Number((r[map.amount] ?? '').replace(/[^0-9.-]/g, '')) * 100) }))
      .filter((l) => l.date && Number.isFinite(l.amount) && l.amount !== 0);
  }, [rows, map]);

  const load = (text: string, name: string) => {
    const parsed = parseCsv(text);
    if (parsed.length < 2) return setError('That file has no transaction lines.');
    setRows(parsed);
    setFileName(name);
    setError('');
    setMap({ date: guess(parsed[0], 'date'), description: guess(parsed[0], 'description'), reference: guess(parsed[0], 'reference'), amount: guess(parsed[0], 'amount') });
  };
  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) return setError('Upload the statement as CSV. Most banks and MoMo portals offer "Export as CSV"; in Excel use Save as > CSV.');
    if (f.size > 10 * 1024 * 1024) return setError('Statements must be 10 MB or smaller.');
    f.text().then((t) => load(t, f.name));
  };

  const runAuto = () => {
    const used = new Set<string>();
    const next: Record<string, string> = {};
    for (const s of statement) {
      const byRef = ledgerLines.find((l) => !used.has(l.id) && l.amount === s.amount && s.reference && refOf.get(l.id) === s.reference);
      const byDate = byRef ?? ledgerLines.find((l) => !used.has(l.id) && l.amount === s.amount && days(l.date, s.date) <= 3);
      if (byDate) {
        used.add(byDate.id);
        next[s.id] = byDate.id;
      }
    }
    setPairs(next);
    setAuto(new Set(Object.keys(next)));
    setStep(3);
  };

  const matchedLedger = new Set(Object.values(pairs));
  const openStatement = statement.filter((s) => !pairs[s.id] && !created[s.id]);
  const openLedger = ledgerLines.filter((l) => !matchedLedger.has(l.id));
  const statementTotal = statement.reduce((a, s) => a + s.amount, 0);
  const ledgerTotal = ledgerLines.reduce((a, l) => a + l.amount, 0);
  const unexplained = [...openStatement.map((s) => s.id), ...openLedger.map((l) => l.id)].filter((id) => !reasons[id]);

  const createFrom = (s: StatementLine) => {
    // Locked weeks cannot take new entries, so the missing entry posts in the current open week.
    const date = isLocked(account.ledgerId, s.date) ? DEMO_TODAY : s.date;
    const method = ACCOUNT_METHODS[account.kind][0];
    const e = addEntry(
      s.amount < 0
        ? { ledgerId: account.ledgerId, type: 'Expense', date, category: 'Administrative and general', method, amount: -s.amount, payee: account.name, description: s.description, department: 'General', reference: s.reference, source: 'Manual', recordedBy: by, note: `From ${account.kind} statement, ${fmtDate(s.date)}` }
        : { ledgerId: account.ledgerId, type: 'Income', date, category: 'Sundry income', method, amount: s.amount, reference: s.reference, source: 'Manual', recordedBy: by, note: `From ${account.kind} statement, ${fmtDate(s.date)}: ${s.description}` },
    );
    // In the month, the new entry pairs with its line; posted later, the line is explained by it.
    if (date === s.date) setPairs((p) => ({ ...p, [s.id]: e.id }));
    setCreated((c) => ({ ...c, [s.id]: date === s.date ? 'Entry created' : `Entry posted ${fmtDate(date)} (week locked)` }));
  };

  const finish = () => {
    saveReconciliation({
      accountId: account.id,
      month,
      status: 'Reconciled',
      statementTotal,
      ledgerTotal,
      matched: Object.keys(pairs).length,
      unmatched: [
        ...openStatement.map((s) => ({ side: 'statement' as const, label: s.description, amount: s.amount, reason: reasons[s.id] })),
        ...openLedger.map((l) => ({ side: 'ledger' as const, label: l.label, amount: l.amount, reason: reasons[l.id] })),
      ],
      by,
      at: new Date().toISOString(),
    });
    onExit(`${account.kind} · ${monthLabel(month)} reconciled`);
  };

  const canNext = [true, statement.length > 0, statement.length > 0, true, true, unexplained.length === 0, true][step];

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title={`Reconcile ${account.kind}`}
        status={<HeroPhaseChip phase={2} />}
        chip={monthLabel(month)}
        subtitle={`${ledgerName(account.ledgerId)} · ${account.name} ${account.masked}`}
        actions={
          <button type="button" onClick={() => onExit()} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/22">
            <ArrowLeft className="h-4 w-4" />
            All accounts
          </button>
        }
      />

      <ol className="mt-6 flex gap-2 overflow-x-auto gf-no-scrollbar" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-bold ${i === step ? 'bg-[#1B2A4E] text-white' : i < step ? 'bg-[#3BA776]/12 text-[#23704C]' : 'bg-white text-[#8A919A] ring-1 ring-[#DDE0E6]'}`} aria-current={i === step ? 'step' : undefined}>
            <span className="tabular-nums">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      <FinCard className="mt-6">
        {step === 1 && (
          <div className="space-y-4">
            <h3 className="text-[18px] font-bold text-[#1B2A4E]">Upload the {monthLabel(month)} statement</h3>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Statement file" />
            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[#DDE0E6] px-6 py-10 text-center">
              <Upload className="h-8 w-8 text-[#2B4373]" />
              <p className="text-[13.5px] font-semibold text-[#1B2A4E]">{fileName || 'CSV export from the bank or MoMo merchant portal, up to 10 MB'}</p>
              {fileName && <p className="text-[12.5px] text-[#5C636B]">{rows.length - 1} lines read</p>}
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} className={secondaryButton}>Choose file</button>
                <button type="button" onClick={() => load(statementCsv(sampleStatement(account, month, entries)), `${account.id}-${month}-statement.csv`)} className={`${secondaryButton} inline-flex items-center gap-1.5`}>
                  <FileSpreadsheet className="h-4 w-4" />
                  Use sample statement
                </button>
              </div>
            </div>
            {error && <p role="alert" className="text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="text-[18px] font-bold text-[#1B2A4E]">Map the columns</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              {FIELDS.map((f) => (
                <div key={f}>
                  <label htmlFor={`map-${f}`} className={labelClass}>{f[0].toUpperCase() + f.slice(1)}</label>
                  <select id={`map-${f}`} value={map[f]} onChange={(e) => setMap({ ...map, [f]: Number(e.target.value) })} className={inputClass}>
                    {rows[0]?.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <StatementTable lines={statement.slice(0, 5)} />
            <p className="text-[12px] text-[#8A919A]">First 5 of {statement.length} lines. Credits are positive, debits negative.</p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[18px] font-bold text-[#1B2A4E]">Auto match</h3>
              <span className="rounded-full bg-[#3BA776]/12 px-3 py-1 text-[12.5px] font-bold text-[#23704C]">{auto.size} of {statement.length} matched by amount, date and reference</span>
            </div>
            <div className="max-h-[480px] overflow-y-auto">
              <StatementTable lines={statement} matched={new Set(Object.keys(pairs))} />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[18px] font-bold text-[#1B2A4E]">Manual match</h3>
              <button
                type="button"
                disabled={!pickS || !pickL}
                onClick={() => {
                  setPairs({ ...pairs, [pickS!]: pickL! });
                  setPickS(null);
                  setPickL(null);
                }}
                className={`${primaryButton} inline-flex items-center gap-1.5`}
              >
                <Link2 className="h-4 w-4" />
                Match selected
              </button>
            </div>
            <p className="text-[12.5px] text-[#5C636B]">Pick a statement line on the left and a ledger entry on the right. If the ledger has no entry, create it from the statement line.</p>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <PickList
                title={`Statement · ${openStatement.length} open`}
                items={openStatement.map((s) => ({ id: s.id, date: s.date, label: s.description, sub: s.reference, amount: s.amount }))}
                picked={pickS}
                onPick={setPickS}
                extra={(id) => (
                  <button type="button" onClick={() => createFrom(statement.find((s) => s.id === id)!)} className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#2B4373] hover:underline">
                    <Plus className="h-3.5 w-3.5" />
                    Create entry
                  </button>
                )}
              />
              <PickList
                title={`Ledger · ${openLedger.length} open`}
                items={openLedger.map((l) => ({ id: l.id, date: l.date, label: l.label, sub: refOf.get(l.id) ?? '', amount: l.amount }))}
                picked={pickL}
                onPick={setPickL}
              />
            </div>
            {pickS && pickL && statement.find((s) => s.id === pickS)!.amount !== ledgerLines.find((l) => l.id === pickL)!.amount && (
              <p className="rounded-xl bg-[#F0A23B]/12 px-3 py-2 text-[12px] font-semibold text-[#8A5A12]">The amounts differ by {fmtGhs(Math.abs(statement.find((s) => s.id === pickS)!.amount - ledgerLines.find((l) => l.id === pickL)!.amount))}. Matching keeps the difference in the summary.</p>
            )}
            {Object.keys(created).length > 0 && <p className="text-[12.5px] font-semibold text-[#23704C]">{Object.keys(created).length} entr{Object.keys(created).length === 1 ? 'y' : 'ies'} created from statement lines.</p>}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h3 className="text-[18px] font-bold text-[#1B2A4E]">Unmatched · give a reason for each</h3>
            {openStatement.length + openLedger.length === 0 ? (
              <p className="rounded-[14px] bg-[#F4F6FA] p-5 text-[13px] text-[#5C636B]">Everything is matched.</p>
            ) : (
              <ul className="divide-y divide-[#EEF1F6]">
                {[...openStatement.map((s) => ({ id: s.id, side: 'Statement', date: s.date, label: s.description, amount: s.amount })), ...openLedger.map((l) => ({ id: l.id, side: 'Ledger', date: l.date, label: l.label, amount: l.amount }))].map((u) => (
                  <li key={u.id} className="grid grid-cols-1 items-center gap-2 py-3 sm:grid-cols-[1fr_auto_240px] sm:gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#1B2A4E]">{u.label}</p>
                      <p className="text-[12px] text-[#5C636B]">{u.side} · {fmtDate(u.date)}</p>
                    </div>
                    <span className="text-right font-bold tabular-nums text-[#1B2A4E]">{fmtGhs(u.amount)}</span>
                    <select aria-label={`Reason for ${u.label}`} value={reasons[u.id] ?? ''} onChange={(e) => setReasons({ ...reasons, [u.id]: e.target.value })} className={`${inputClass} !h-10`}>
                      <option value="">Choose a reason</option>
                      {REASONS.map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h3 className="text-[18px] font-bold text-[#1B2A4E]">Summary</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Figure label="Statement total" value={fmtGhs(statementTotal)} />
              <Figure label="Ledger total" value={fmtGhs(ledgerTotal)} />
              <Figure label="Difference" value={fmtGhs(statementTotal - ledgerTotal)} tone={statementTotal === ledgerTotal ? 'ok' : 'warn'} />
            </div>
            <table className="w-full text-[13px]">
              <tbody>
                <tr className="h-11 border-b border-[#EEF1F6]"><td className="text-[#363F48]">Matched lines</td><td className="text-right font-bold tabular-nums">{Object.keys(pairs).length}</td></tr>
                <tr className="h-11 border-b border-[#EEF1F6]"><td className="text-[#363F48]">Entries created from the statement</td><td className="text-right font-bold tabular-nums">{Object.keys(created).length}</td></tr>
                <tr className="h-11 border-b border-[#EEF1F6]"><td className="text-[#363F48]">Explained items</td><td className="text-right font-bold tabular-nums">{openStatement.length + openLedger.length}</td></tr>
              </tbody>
            </table>
            <p className="text-[12px] text-[#8A919A]">The difference is fully explained by the reasons given and any entries posted after the month (shown in their own week).</p>
          </div>
        )}
      </FinCard>

      <div className="mt-6 flex justify-between gap-2">
        <button type="button" onClick={() => (step === 1 ? onExit() : setStep(step - 1))} className={ghostButton}>Back</button>
        {step < 6 ? (
          <button type="button" disabled={!canNext} onClick={() => (step === 2 ? runAuto() : setStep(step + 1))} className={primaryButton}>
            {step === 2 ? 'Run auto match' : 'Next'}
          </button>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} className={primaryButton}>Mark reconciled</button>
        )}
      </div>
      {step === 5 && unexplained.length > 0 && <p className="mt-2 text-right text-[12px] font-semibold text-[#8A5A12]">{unexplained.length} item{unexplained.length === 1 ? '' : 's'} still need a reason</p>}

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Mark reconciled?"
        description={`${account.kind} · ${monthLabel(month)}`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(false)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={finish} className={primaryButton}>Mark reconciled</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">Statement {fmtGhs(statementTotal)} against ledger {fmtGhs(ledgerTotal)}. The reconciliation and its reasons are saved for the month close and the GEM accountant.</p>
      </Modal>
    </div>
  );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'warn' }) {
  return (
    <div className="rounded-2xl border border-[#DDE0E6] p-4">
      <p className="text-[12px] font-semibold text-[#5C636B]">{label}</p>
      <p className={`mt-1 text-[20px] font-bold tabular-nums ${tone === 'ok' ? 'text-[#23704C]' : tone === 'warn' ? 'text-[#B03A33]' : 'text-[#1B2A4E]'}`}>{value}</p>
    </div>
  );
}

function StatementTable({ lines, matched }: { lines: StatementLine[]; matched?: Set<string> }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[560px] text-[13px]">
        <thead>
          <tr className="text-left text-[12px] font-bold text-[#5C636B]">
            <th className="py-2 pr-3">Date</th>
            <th className="px-3 py-2">Description</th>
            <th className="px-3 py-2">Reference</th>
            <th className="py-2 pl-3 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => {
            const ok = matched?.has(l.id);
            return (
              <tr key={l.id} className={`h-14 border-t border-[#EEF1F6] ${ok ? 'bg-[#3BA776]/8' : ''}`}>
                <td className="py-2 pr-3 whitespace-nowrap text-[#363F48]">
                  <span className="inline-flex items-center gap-1.5">
                    {matched && (ok ? <CheckCircle2 className="h-4 w-4 text-[#3BA776]" aria-label="Matched" /> : <CircleDashed className="h-4 w-4 text-[#8A919A]" aria-label="Not matched" />)}
                    {fmtDate(l.date)}
                  </span>
                </td>
                <td className="px-3 text-[#1B2A4E]">{l.description}</td>
                <td className="px-3 tabular-nums text-[#5C636B]">{l.reference}</td>
                <td className={`py-2 pl-3 text-right font-bold whitespace-nowrap tabular-nums ${l.amount < 0 ? 'text-[#B03A33]' : 'text-[#1B2A4E]'}`}>{fmtGhs(l.amount)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PickList({ title, items, picked, onPick, extra }: { title: string; items: { id: string; date: string; label: string; sub: string; amount: number }[]; picked: string | null; onPick: (id: string | null) => void; extra?: (id: string) => ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#DDE0E6]">
      <p className="border-b border-[#EEF1F6] px-4 py-3 text-[13px] font-bold text-[#1B2A4E]">{title}</p>
      <ul className="max-h-[420px] overflow-y-auto p-2" aria-label={title}>
        {items.length === 0 && <li className="p-4 text-center text-[12.5px] text-[#8A919A]">Nothing left to match</li>}
        {items.map((it) => (
          <li key={it.id} className={`flex items-center gap-2 rounded-xl px-3 py-2.5 ${picked === it.id ? 'bg-[#2B4373]/10 ring-2 ring-[#2B4373]' : 'hover:bg-[#F7F8FB]'}`}>
            <button type="button" onClick={() => onPick(picked === it.id ? null : it.id)} aria-pressed={picked === it.id} className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold text-[#1B2A4E]">{it.label}</span>
                <span className="block text-[11.5px] text-[#5C636B]">{fmtDate(it.date)}{it.sub ? ` · ${it.sub}` : ''}</span>
              </span>
              <span className={`shrink-0 font-bold tabular-nums ${it.amount < 0 ? 'text-[#B03A33]' : 'text-[#1B2A4E]'}`}>{fmtGhs(it.amount)}</span>
            </button>
            {extra?.(it.id)}
          </li>
        ))}
      </ul>
    </div>
  );
}
