import { confirm as confirmLog, waitingLike } from '../ledger/rules';
import { ledgerActor } from '../ledger/actors';
import { nowAt } from '../ledger/store';
import { useLedger } from '../ledger/useLedger';
import { KeyboardEvent, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Download, Plus, Send, Trash2, Upload, UserRound, X } from 'lucide-react';
import { downloadFile, parseCsv, toCsv } from '../components/attendance/csv';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { Giver, useGiverSearch } from '../components/finance/RecordIncomeDrawer';
import { ghostButton, inputClass, labelClass, primaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, LedgerChip, heroGhostButtonClass, useToast } from '../components/finance/financeUi';
import { financeAccess } from '../components/finance/financeAccess';
import { Modal } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { usePeople } from '../context/PeopleContext';
import { DEMO_TODAY, LedgerId, Method, fmtGhs, ledgerName, parseGhs, weekOf } from '../data/financeData';
import { useFinanceLists, useIndividualGiving } from '../settings/useProcessRules';

interface Row {
  key: number;
  giver: Giver | null;
  query: string;
  anonymous: boolean;
  amount: string;
  method: Method;
  reference: string;
  date: string;
  note: string;
}

const COLS = ['member', 'amount', 'method', 'reference', 'date', 'note'] as const;
type Col = (typeof COLS)[number];
const FIELDS = ['Membership no', 'Name', 'Amount', 'Method', 'Reference', 'Date', 'Note'] as const;
type Field = (typeof FIELDS)[number];

let rowSeq = 0;
const blank = (date = DEMO_TODAY, method: Method = 'Cash'): Row => ({ key: ++rowSeq, giver: null, query: '', anonymous: false, amount: '', method, reference: '', date, note: '' });
const isEmpty = (r: Row) => !r.giver && !r.anonymous && !r.amount.trim() && !r.query.trim();
const cellId = (key: number, col: Col) => `bt-${key}-${col}`;

export function BulkTithePage() {
  const { methods } = useFinanceLists();
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const individual = useIndividualGiving();
  const { entries, addEntries, isLocked } = useFinance();
  const ledgerRun = useLedger();
  const { people } = usePeople();
  const [rows, setRows] = useState<Row[]>(() => [blank(), blank(), blank()]);
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  const [importData, setImportData] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const ledger = access?.recordLedger;
  if (!access || !ledger || !individual) return <Navigate to="/finance" replace />;

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const focus = (key: number, col: Col) => window.setTimeout(() => document.getElementById(cellId(key, col))?.focus(), 0);

  const addRow = (after?: Row) => {
    // New rows inherit the date and method of the row above: batches usually share both.
    const r = blank(after?.date, after?.method);
    setRows((rs) => {
      if (!after) return [...rs, r];
      const i = rs.findIndex((x) => x.key === after.key);
      return [...rs.slice(0, i + 1), r, ...rs.slice(i + 1)];
    });
    focus(r.key, 'member');
  };

  const onEnter = (e: KeyboardEvent, row: Row) => {
    if (e.key !== 'Enter' || e.defaultPrevented) return;
    e.preventDefault();
    const i = rows.findIndex((r) => r.key === row.key);
    if (i === rows.length - 1) addRow(row);
    else focus(rows[i + 1].key, 'member');
  };

  const filled = rows.filter((r) => !isEmpty(r));
  const errorsOf = (r: Row) => ({
    member: !r.giver && !r.anonymous ? (r.query.trim() ? 'Pick a member from the list' : 'Member or Anonymous') : '',
    amount: parseGhs(r.amount) ? '' : 'Amount',
    date: r.date > DEMO_TODAY ? 'Future date' : isLocked(ledger, r.date) ? `Week ${weekOf(r.date)} locked` : '',
    reference: r.method !== 'Cash' && !r.reference.trim() ? 'Reference' : '',
  });
  const invalid = filled.filter((r) => Object.values(errorsOf(r)).some(Boolean));
  const total = filled.reduce((a, r) => a + (parseGhs(r.amount) ?? 0), 0);

  // Duplicate checks: same member twice in this batch, or already tithed that day.
  const counts = new Map<string, number>();
  filled.forEach((r) => r.giver && counts.set(r.giver.id, (counts.get(r.giver.id) ?? 0) + 1));
  // A member who already logged this tithe in the app: posting confirms their log instead, so it counts once.
  const loggedOf = (r: Row) => {
    const amount = parseGhs(r.amount);
    if (!r.giver || r.anonymous || !amount) return undefined;
    return waitingLike(ledgerRun.state, { memberId: r.giver.id, amount, date: r.date, reference: r.reference.trim() || undefined }).find((x) => x.items.length === 1 && x.items[0].purpose === 'tithe');
  };
  const warningOf = (r: Row) => {
    if (!r.giver) return '';
    if (loggedOf(r)) return 'Logged in the member app: posting confirms their log';
    if ((counts.get(r.giver.id) ?? 0) > 1) return 'Listed twice in this batch';
    const prior = entries.find((e) => e.giverId === r.giver!.id && e.category === 'Tithes' && e.date === r.date && e.status !== 'Reversed');
    return prior ? `Already has a tithe on this date (${fmtGhs(prior.amount)})` : '';
  };

  const post = () => {
    const actor = ledgerActor(roleId, role.personaName);
    let confirmed = 0;
    const refused: string[] = [];
    const fresh = filled.filter((r) => {
      const sub = loggedOf(r);
      if (!sub) return true;
      const done = ledgerRun.run(confirmLog(ledgerRun.read(), sub.id, actor, ledgerRun.ctx(), nowAt()));
      if (done.ok) confirmed++;
      else refused.push(`${sub.memberName}: ${done.why}`);
      return false;
    });
    const list = fresh.map((r) => ({
      ledgerId: ledger as LedgerId,
      type: 'Income' as const,
      date: r.date,
      category: 'Tithes' as const,
      method: r.method,
      network: r.method === 'MoMo' ? ('MTN' as const) : undefined,
      amount: parseGhs(r.amount)!,
      ...(r.anonymous ? { anonymous: true } : { giverId: r.giver!.id, giverName: r.giver!.name }),
      reference: r.reference.trim() || undefined,
      note: r.note.trim() || undefined,
      source: 'Bulk tithe' as const,
      recordedBy: role.personaName,
    }));
    if (list.length) addEntries(list);
    setConfirm(false);
    setTried(false);
    setRows([blank(), blank(), blank()]);
    showToast([`Batch posted · ${list.length} tithes`, confirmed ? `${confirmed} confirmed from the member app` : '', refused.length ? `Not confirmed: ${refused.join('; ')}` : '', fmtGhs(total)].filter(Boolean).join(' · '));
  };

  const downloadTemplate = () =>
    downloadFile('tithe-batch-template.csv', toCsv([...FIELDS], [['GFC/AHD/2018/0004', 'Ama Owusu', '250.00', 'MoMo', '3245678901', DEMO_TODAY, ''], ['', 'Kwame Asare', '100', 'Cash', '', DEMO_TODAY, 'Envelope']]));

  const importRows = (map: Record<Field, number>) => {
    if (!importData) return;
    const get = (cells: string[], f: Field) => (map[f] >= 0 ? (cells[map[f]] ?? '').trim() : '');
    const added = importData.rows
      .filter((c) => c.some((x) => x.trim()))
      .map((cells): Row => {
        const no = get(cells, 'Membership no').toLowerCase();
        const name = get(cells, 'Name').toLowerCase();
        // Deceased members are left unmatched so the treasurer sees and resolves the row.
        const p = people.find((x) => x.membershipStatus !== 'Deceased' && ((no && x.membershipNo.toLowerCase() === no) || (name && x.fullName.toLowerCase() === name)));
        const m = methods.find((x) => x.toLowerCase().startsWith(get(cells, 'Method').toLowerCase() || 'cash')) ?? 'Cash';
        const d = get(cells, 'Date');
        return {
          ...blank(/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : DEMO_TODAY, m),
          giver: p ? { id: p.id, name: p.fullName, membershipNo: p.membershipNo, branch: p.branchName } : null,
          query: p ? '' : get(cells, 'Name') || get(cells, 'Membership no'),
          amount: get(cells, 'Amount').replace(/[^\d.,]/g, ''),
          reference: get(cells, 'Reference'),
          note: get(cells, 'Note'),
        };
      });
    setRows((rs) => [...rs.filter((r) => !isEmpty(r)), ...added]);
    setImportData(null);
    const unmatched = added.filter((r) => !r.giver).length;
    showToast(`${added.length} rows imported${unmatched ? ` · ${unmatched} ${unmatched === 1 ? 'needs' : 'need'} a member picked` : ''}`);
  };

  return (
    <div className="pb-32">
      <FinanceHeroCard
        title="Bulk tithe entry"
        chip="Tithes"
        subtitle="Enter a stack of tithe envelopes or a MoMo statement in one go"
        tooltip="Tab moves across cells. Enter adds a row. New rows copy the date and method from the row above."
        toolbar={<LedgerChip v={ledger} />}
        actions={
          <>
            <button type="button" onClick={() => navigate('/finance/income')} className={heroGhostButtonClass}>
              <ArrowLeft className="h-4 w-4" />
              Income ledger
            </button>
            <button type="button" onClick={downloadTemplate} className={heroGhostButtonClass}>
              <Download className="h-4 w-4" />
              Template
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className={heroGhostButtonClass}>
              <Upload className="h-4 w-4" />
              Upload
            </button>
          </>
        }
      />
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        aria-label="Upload batch file"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) setImportData(parseCsv(await f.text()));
        }}
      />

      <FinCard className="mt-6" title={`${ledgerName(ledger)} · batch`} action={<button type="button" onClick={() => addRow(rows[rows.length - 1])} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline"><Plus className="h-4 w-4" />Add row</button>}>
        <div className="relative -mx-6 overflow-x-auto">
          <table className="w-full min-w-[1040px] text-[13px]">
            <thead>
              <tr className="bg-[#F7F8FB] text-left text-[12px] font-bold text-[#5C636B]">
                <th className="w-10 px-3 py-2.5 pl-6">#</th>
                <th className="px-2 py-2.5">Member</th>
                <th className="w-[92px] px-2 py-2.5">Anonymous</th>
                <th className="w-[130px] px-2 py-2.5 text-right">Amount (GHS)</th>
                <th className="w-[140px] px-2 py-2.5">Method</th>
                <th className="w-[150px] px-2 py-2.5">Reference</th>
                <th className="w-[150px] px-2 py-2.5">Date</th>
                <th className="px-2 py-2.5">Note</th>
                <th className="w-12 px-2 py-2.5 pr-6"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const err = tried && !isEmpty(r) ? errorsOf(r) : null;
                const warn = warningOf(r);
                const cell = (bad?: string) => `h-10 w-full rounded-lg border bg-white px-2 text-[13px] outline-none focus:border-[#2B4373] focus:ring-2 focus:ring-[#2B4373]/15 ${bad ? 'border-[#E5534B]' : 'border-[#DDE0E6]'}`;
                return (
                  <tr key={r.key} className="border-t border-[#EEF1F6] align-top">
                    <td className="px-3 pt-4 pl-6 text-[12px] font-semibold text-[#8A919A]">{i + 1}</td>
                    <td className="px-2 py-2">
                      <MemberCell row={r} bad={err?.member} onPatch={(p) => patch(r.key, p)} onEnter={(e) => onEnter(e, r)} />
                      {warn && (
                        <p className="mt-1 flex items-center gap-1 text-[11.5px] font-semibold text-[#8A5A12]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {warn}
                        </p>
                      )}
                    </td>
                    <td className="px-2 pt-4 text-center">
                      <input
                        type="checkbox"
                        checked={r.anonymous}
                        aria-label={`Row ${i + 1} anonymous`}
                        onChange={(e) => patch(r.key, { anonymous: e.target.checked, giver: e.target.checked ? null : r.giver, query: e.target.checked ? '' : r.query })}
                        className="h-4 w-4 accent-[#2B4373]"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input id={cellId(r.key, 'amount')} inputMode="decimal" aria-label={`Row ${i + 1} amount`} value={r.amount} onChange={(e) => patch(r.key, { amount: e.target.value })} onKeyDown={(e) => onEnter(e, r)} placeholder="0.00" className={`${cell(err?.amount)} text-right font-bold tabular-nums`} />
                    </td>
                    <td className="px-2 py-2">
                      <select id={cellId(r.key, 'method')} aria-label={`Row ${i + 1} method`} value={r.method} onChange={(e) => patch(r.key, { method: e.target.value as Method })} onKeyDown={(e) => onEnter(e, r)} className={cell()}>
                        {methods.map((m) => <option key={m}>{m}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-2">
                      <input id={cellId(r.key, 'reference')} aria-label={`Row ${i + 1} reference`} value={r.reference} onChange={(e) => patch(r.key, { reference: e.target.value })} onKeyDown={(e) => onEnter(e, r)} placeholder={r.method === 'MoMo' ? 'Transaction ID' : r.method === 'Cash' ? 'Optional' : ''} className={`${cell(err?.reference)} tabular-nums`} />
                    </td>
                    <td className="px-2 py-2">
                      <input id={cellId(r.key, 'date')} type="date" max={DEMO_TODAY} aria-label={`Row ${i + 1} date`} value={r.date} onChange={(e) => patch(r.key, { date: e.target.value })} onKeyDown={(e) => onEnter(e, r)} className={cell(err?.date)} />
                      {err?.date && <p className="mt-1 text-[11px] font-semibold text-[#B03A33]">{err.date}</p>}
                    </td>
                    <td className="px-2 py-2">
                      <input id={cellId(r.key, 'note')} aria-label={`Row ${i + 1} note`} value={r.note} onChange={(e) => patch(r.key, { note: e.target.value })} onKeyDown={(e) => onEnter(e, r)} className={cell()} />
                    </td>
                    <td className="px-2 pt-2 pr-6">
                      <button type="button" aria-label={`Remove row ${i + 1}`} onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [blank()]))} className="flex h-10 w-10 items-center justify-center rounded-full text-[#8A919A] hover:bg-[#F2F4F8] hover:text-[#B03A33]">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </FinCard>

      {/* Running total bar */}
      <div className="fixed right-4 bottom-20 left-4 z-30 lg:bottom-6 lg:left-[300px]">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDE0E6] bg-white px-5 py-3 shadow-[0_10px_28px_rgba(27,42,78,0.14)]">
          <div className="flex items-center gap-5">
            <div>
              <p className="text-[11.5px] font-semibold text-[#5C636B]">Tithes</p>
              <p className="text-[16px] font-bold text-[#1B2A4E] tabular-nums" data-no-count>{filled.length}</p>
            </div>
            <div>
              <p className="text-[11.5px] font-semibold text-[#5C636B]">Running total</p>
              <p className="text-[16px] font-bold text-[#1B2A4E] tabular-nums" data-no-count>{fmtGhs(total)}</p>
            </div>
            {tried && invalid.length > 0 && <p className="text-[12.5px] font-semibold text-[#B03A33]">{invalid.length} {invalid.length === 1 ? 'row needs' : 'rows need'} fixing</p>}
          </div>
          <button
            type="button"
            disabled={filled.length === 0}
            onClick={() => {
              setTried(true);
              if (invalid.length === 0) setConfirm(true);
            }}
            className={`${primaryButton} inline-flex items-center gap-2`}
          >
            <Send className="h-4 w-4" />
            Post batch
          </button>
        </div>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Post this batch?"
        description={`${filled.length} tithes into ${ledgerName(ledger)}. Each appears on the member's giving record.`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(false)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={post} className={primaryButton}>Post {fmtGhs(total)}</button>
          </div>
        }
      >
        <ul className="space-y-1.5 text-[13px]">
          {methods.map((m) => {
            const list = filled.filter((r) => r.method === m);
            return list.length ? (
              <li key={m} className="flex justify-between">
                <span className="text-[#5C636B]">{m} ({list.length})</span>
                <span className="font-bold text-[#1B2A4E] tabular-nums">{fmtGhs(list.reduce((a, r) => a + (parseGhs(r.amount) ?? 0), 0))}</span>
              </li>
            ) : null;
          })}
          <li className="flex justify-between border-t border-[#EEF1F6] pt-2">
            <span className="text-[#5C636B]">Anonymous</span>
            <span className="font-bold text-[#1B2A4E]">{filled.filter((r) => r.anonymous).length}</span>
          </li>
          {filled.some((r) => warningOf(r)) && (
            <li className="flex items-start gap-2 rounded-xl bg-[#F0A23B]/12 px-3 py-2 text-[12px] font-semibold text-[#8A5A12]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {filled.filter((r) => warningOf(r)).length} possible duplicates. Check before posting.
            </li>
          )}
        </ul>
      </Modal>

      <ColumnMapper data={importData} onClose={() => setImportData(null)} onImport={importRows} />
      <FinanceToast message={toast} />
    </div>
  );
}

/* ---------------- member cell ---------------- */

function MemberCell({ row, bad, onPatch, onEnter }: { row: Row; bad?: string; onPatch: (p: Partial<Row>) => void; onEnter: (e: KeyboardEvent) => void }) {
  const candidates = useGiverSearch(row.query, 5);
  const [hi, setHi] = useState(0);
  const [open, setOpen] = useState(false);

  if (row.anonymous) return <div className="flex h-10 items-center rounded-lg bg-[#F7F8FB] px-3 text-[12.5px] font-semibold text-[#5C636B]">Anonymous</div>;
  if (row.giver)
    return (
      <div className="flex h-10 items-center gap-2 rounded-lg border border-[#DDE0E6] px-2.5">
        <UserRound className="h-4 w-4 shrink-0 text-[#2B4373]" />
        <span className="min-w-0 flex-1 truncate font-semibold text-[#1B2A4E]">
          {row.giver.name} <span className="font-normal text-[#8A919A]">{row.giver.membershipNo}</span>
        </span>
        <button type="button" aria-label="Clear member" onClick={() => onPatch({ giver: null })} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#F2F4F8]">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );

  const pick = (g: Giver) => {
    onPatch({ giver: g, query: '' });
    setOpen(false);
    window.setTimeout(() => document.getElementById(cellId(row.key, 'amount'))?.focus(), 0);
  };
  return (
    <div className="relative">
      <input
        id={cellId(row.key, 'member')}
        aria-label="Member"
        value={row.query}
        autoComplete="off"
        onChange={(e) => {
          onPatch({ query: e.target.value });
          setOpen(true);
          setHi(0);
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (open && candidates.length) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') e.preventDefault();
            if (e.key === 'ArrowDown') return setHi((h) => Math.min(h + 1, candidates.length - 1));
            if (e.key === 'ArrowUp') return setHi((h) => Math.max(h - 1, 0));
            if (e.key === 'Enter') return pick(candidates[hi]);
          }
          onEnter(e);
        }}
        placeholder="Name or membership no."
        className={`h-10 w-full rounded-lg border bg-white px-2.5 text-[13px] outline-none focus:border-[#2B4373] focus:ring-2 focus:ring-[#2B4373]/15 ${bad ? 'border-[#E5534B]' : 'border-[#DDE0E6]'}`}
      />
      {open && candidates.length > 0 && (
        <ul className="absolute top-full right-0 left-0 z-20 mt-1 rounded-xl border border-[#DDE0E6] bg-white p-1 shadow-lg" role="listbox">
          {candidates.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === hi}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(c)} className={`flex w-full flex-col rounded-lg px-3 py-1.5 text-left ${i === hi ? 'bg-[#EEF1F6]' : 'hover:bg-[#F2F4F8]'}`}>
                <span className="text-[13px] font-bold text-[#1B2A4E]">{c.name}</span>
                <span className="text-[11px] text-[#5C636B]">{c.membershipNo || 'No membership no.'} · {c.branch}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {bad && <p className="mt-1 text-[11px] font-semibold text-[#B03A33]">{bad}</p>}
    </div>
  );
}

/* ---------------- column mapping ---------------- */

function ColumnMapper({ data, onClose, onImport }: { data: { headers: string[]; rows: string[][] } | null; onClose: () => void; onImport: (map: Record<Field, number>) => void }) {
  const guess = useMemo(() => {
    const m = {} as Record<Field, number>;
    FIELDS.forEach((f) => {
      const key = f.toLowerCase().split(' ')[0];
      m[f] = data ? data.headers.findIndex((h) => h.toLowerCase().includes(key)) : -1;
    });
    return m;
  }, [data]);
  const [map, setMap] = useState<Record<Field, number> | null>(null);
  const current = map ?? guess;
  if (!data) return null;
  const ready = current.Amount >= 0 && (current.Name >= 0 || current['Membership no'] >= 0);
  return (
    <Modal
      open
      onClose={() => {
        setMap(null);
        onClose();
      }}
      title="Match your columns"
      description={`${data.rows.length} rows found. Excel files: save as CSV first.`}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => {
              onImport(current);
              setMap(null);
            }}
            className={primaryButton}
          >
            Import {data.rows.length} rows
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f}>
            <label htmlFor={`map-${f}`} className={labelClass}>{f}{(f === 'Amount' || f === 'Name') && <span className="text-[#B03A33]"> *</span>}</label>
            <select id={`map-${f}`} value={current[f]} onChange={(e) => setMap({ ...current, [f]: Number(e.target.value) })} className={inputClass}>
              <option value={-1}>Not in file</option>
              {data.headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
            </select>
          </div>
        ))}
      </div>
      {!ready && <p className="mt-3 text-[12px] font-semibold text-[#B03A33]">Map Amount and either Name or Membership no.</p>}
      <p className="mt-4 text-[12px] font-bold text-[#5C636B]">Preview</p>
      <div className="relative mt-1 overflow-x-auto rounded-xl border border-[#DDE0E6]">
        <table className="w-full text-[12px]">
          <tbody>
            {data.rows.slice(0, 3).map((r, i) => (
              <tr key={i} className="border-t border-[#EEF1F6] first:border-0">
                {r.map((c, j) => <td key={j} className="px-2 py-1.5 whitespace-nowrap text-[#363F48]">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
