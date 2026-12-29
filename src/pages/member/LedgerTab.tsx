import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { DEMO_TODAY, fmtGhs } from '../../data/financeData';
import { METHOD_WORDS, PayMethod, Purpose, SubmissionStatus } from '../../ledger/types';
import { useLedgerState } from '../../ledger/store';
import { byMonth, filterRows, memberRows, monthName } from '../../ledger/view';
import { useMemberAccount } from '../../member/useMemberApp';
import { EmptyState, focusLight } from '../../components/pwa';
import { card } from '../../components/member/memberUi';
import { EntrySheet, HIDDEN, Person, RowItem, useShowAmounts } from './givingUi';

const TABS: { id: Purpose | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'tithe', label: 'Tithes' },
  { id: 'welfare', label: 'Welfare' },
  { id: 'pledge', label: 'Pledges' },
];
const STATUSES: SubmissionStatus[] = ['Waiting', 'Need more details', 'Confirmed', 'Not confirmed', 'Cancelled', 'Reversed'];
const select = `h-12 w-full min-w-0 rounded-p-ctl border border-p-field bg-p-card px-3 text-p-label font-bold text-p-navy ${focusLight}`;

/** A3: the member's own ledger. Month totals count confirmed entries only; Waiting shows but never adds up. */
export function LedgerTab({ person }: { person: Person }) {
  const a = useMemberAccount();
  const state = useLedgerState();
  const [params, setParams] = useSearchParams();
  const [show, setShow] = useShowAmounts();
  const [tab, setTab] = useState<Purpose | 'all'>('all');
  const [year, setYear] = useState(DEMO_TODAY.slice(0, 4));
  const [status, setStatus] = useState<SubmissionStatus | ''>((params.get('status') as SubmissionStatus) ?? '');
  const [method, setMethod] = useState<PayMethod | ''>('');
  const money = (v: number) => (show ? fmtGhs(v) : HIDDEN);

  const all = useMemo(() => memberRows(state, person.id), [state, person.id]);
  const years = useMemo(() => [...new Set([DEMO_TODAY.slice(0, 4), ...all.map((r) => r.date.slice(0, 4))])].sort().reverse(), [all]);
  const rows = filterRows(all, { purpose: tab === 'all' ? undefined : tab, year, status: status || undefined, method: method || undefined });
  const openId = params.get('open');
  const open = all.find((r) => r.id === openId);
  const setOpen = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set('open', id);
    else next.delete('open');
    setParams(next, { replace: !id });
  };

  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-ledger>
      <div className="flex items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-4 gap-1 rounded-p-ctl bg-p-soft-blue p-1" role="tablist" aria-label="What for">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`p-press min-h-11 rounded-[12px] px-1 text-p-label font-bold ${focusLight} ${tab === t.id ? 'bg-p-navy text-p-on-navy' : 'text-p-navy'}`} data-ledger-tab={t.id}>
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'Hide amounts' : 'Show amounts'} className={`p-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-p-line bg-p-card text-p-navy ${focusLight}`} data-ledger-show>
          {show ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year" className={select} data-ledger-year>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as SubmissionStatus | '')} aria-label="Status" className={select} data-ledger-status>
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value as PayMethod | '')} aria-label="How paid" className={select} data-ledger-method>
          <option value="">Any way</option>
          {(Object.keys(METHOD_WORDS) as PayMethod[]).map((m) => <option key={m} value={m}>{METHOD_WORDS[m]}</option>)}
        </select>
      </div>

      {rows.length ? (
        <div className="space-y-4">
          {byMonth(rows).map((m) => (
            <section key={m.month} data-ledger-month={m.month} aria-label={monthName(m.month)}>
              <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                <h2 className="text-p-body font-bold text-p-navy">{monthName(m.month)}</h2>
                <span className="text-p-label font-bold tabular-nums text-p-quiet" data-ledger-month-total>Confirmed {money(m.total)}</span>
              </div>
              <ul className={`${card} divide-y divide-p-line overflow-hidden`}>
                {m.rows.map((r) => <RowItem key={r.id} row={r} money={money} onOpen={() => setOpen(r.id)} />)}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState title="Nothing here" detail={all.length ? 'Try another year, status or way of paying.' : 'Payments you log, and payments finance records for you, show here.'} />
      )}
      <p className="text-p-label font-medium text-p-quiet">Anonymous gifts are not linked to you, so they do not show here.</p>

      {open && <EntrySheet row={open} person={person} userId={a.userId} money={money} onClose={() => setOpen(null)} />}
    </div>
  );
}
