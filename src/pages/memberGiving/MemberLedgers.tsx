import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, HandCoins, HeartHandshake, Lock, Plus, Search, Target } from 'lucide-react';
import { EntryDrawer } from '../../components/finance/EntryDrawer';
import { FinanceToast } from '../../components/finance/FinanceRecordActions';
import { printGivingStatement } from '../../components/finance/exportUtils';
import { FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../../components/finance/financeForm';
import { FinCard, KpiTile, useToast } from '../../components/finance/financeUi';
import { useFinance } from '../../context/FinanceContext';
import { usePeople } from '../../context/PeopleContext';
import { DEMO_TODAY, LEDGERS, LedgerId, fmtDate, fmtGhs, ledgerName } from '../../data/financeData';
import { addForMember, canSeeMember, linkLine, recordStatement, openLedger, paidUpTo, pledgeAmount, pledgePaid, resolveId, totals } from '../../ledger/rules';
import { nowAt } from '../../ledger/store';
import { Actor, METHOD_WORDS, ONLINE, PURPOSE_CATEGORY, PURPOSE_WORDS, PayMethod, Purpose } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { useSettingValue } from '../../settings/useProcessRules';
import { filterRows, forWords, memberRows, monthName, statementSheet } from '../../ledger/view';
import { MEMBER_ACCOUNTS, regPersonId } from '../../member/accounts';
import { ItemsEditor, Pill, Row, SubmissionDrawer, blankDraft, fromDraft, type Draft } from './parts';

const YEAR = DEMO_TODAY.slice(0, 4);
export interface Member {
  id: string;
  name: string;
  membershipNo: string;
  phone: string;
  branch?: LedgerId;
  age?: number;
}

/** Everyone with a ledger or a member record: People, member app accounts, and givers named on income. */
export function useDirectory(): Member[] {
  const { people } = usePeople();
  const { state, ctx } = useLedger();
  return useMemo(() => {
    const out = new Map<string, Member>();
    const c = ctx();
    for (const p of people) if (!p.categories.includes('Child')) out.set(p.id, { id: p.id, name: p.fullName, membershipNo: p.membershipNo, phone: p.phone ?? '', branch: c.memberBranch(p.id), age: p.age });
    // An app account linked to a People record is that person, not a second one.
    for (const a of MEMBER_ACCOUNTS) if (a.age >= 18 && !out.has(regPersonId(a)) && !out.has(a.personId)) out.set(a.personId, { id: a.personId, name: a.fullName, membershipNo: a.membershipNo ?? '', phone: a.phone, branch: c.memberBranch(a.personId), age: a.age });
    const names = new Map(c.income.filter((e) => e.giverId && e.giverName).map((e) => [e.giverId!, e.giverName!]));
    for (const l of state.ledger) {
      const id = resolveId(state, l.memberId);
      if (!out.has(id)) out.set(id, { id, name: names.get(l.memberId) ?? state.submissions.find((x) => x.memberId === l.memberId)?.memberName ?? 'Member', membershipNo: '', phone: '', branch: c.memberBranch(id) });
    }
    return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [people, state, ctx]);
}

/** B2: find a member, then their whole ledger. Opening a ledger is recorded. */
export function MemberLedgers({ actor, memberId }: { actor: Actor; memberId?: string }) {
  const navigate = useNavigate();
  const { ctx } = useLedger();
  const directory = useDirectory();
  const [query, setQuery] = useState('');
  if (memberId) return <OneLedger actor={actor} member={directory.find((m) => m.id === memberId) ?? { id: memberId, name: 'Member', membershipNo: '', phone: '' }} />;

  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, '');
  // A branch treasurer finds only their own branch's members.
  const found = q.length < 2 ? [] : directory.filter((m) => canSeeMember(actor, m.id, ctx()) && (m.name.toLowerCase().includes(q) || m.membershipNo.toLowerCase().includes(q) || (digits.length >= 4 && m.phone.replace(/\D/g, '').includes(digits)))).slice(0, 25);
  return (
    <FinCard title="Member ledgers">
      <label htmlFor="mg-search" className={labelClass}>Name, phone or membership number</label>
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
        <input id="mg-search" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputClass} pl-10`} placeholder="For example Efua or GFC-AH" autoComplete="off" data-mg-search />
      </div>
      {q.length >= 2 && (
        <ul className="mt-4 divide-y divide-[#EEF1F6]" data-mg-results>
          {found.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => navigate(`/finance/member-giving/ledgers/${encodeURIComponent(m.id)}`)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-[#F7F8FB]" data-mg-result={m.id}>
                <span>
                  <span className="block text-[13.5px] font-bold text-[#1B2A4E]">{m.name}</span>
                  <span className="block text-[12px] text-[#5C636B]">{[m.membershipNo, m.phone, m.branch && ledgerName(m.branch)].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="text-[12.5px] font-bold text-[#2B4373]">Open ledger</span>
              </button>
            </li>
          ))}
          {!found.length && <li className="py-3 text-[13px] text-[#5C636B]">No member found{actor.role === 'branch-treasurer' ? ` in ${ledgerName(actor.branchId!)}` : ''}.</li>}
        </ul>
      )}
    </FinCard>
  );
}

const TABS: { id: Purpose | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'tithe', label: 'Tithes' },
  { id: 'welfare', label: 'Welfare' },
  { id: 'pledge', label: 'Pledges' },
];

function OneLedger({ actor, member }: { actor: Actor; member: Member }) {
  const navigate = useNavigate();
  const { entries, pledges, campaigns, receipts, logAudit } = useFinance();
  const signatory = useSettingValue<string>('finance.statementSignatory') || undefined;
  const { state, ctx, run, read } = useLedger();
  const [toast, showToast] = useToast();
  const [tab, setTab] = useState<Purpose | 'all'>('all');
  const [year, setYear] = useState(YEAR);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const allowed = canSeeMember(actor, member.id, ctx());
  const logged = useRef('');

  // Every opening of someone's ledger is recorded, in the giving audit and in Finance's.
  useEffect(() => {
    if (!allowed || logged.current === member.id) return;
    logged.current = member.id;
    run(openLedger(read(), actor, member.id, ctx(), nowAt()));
    logAudit('View individual giving', `${member.name} · member ledger`, actor.name);
  }, [allowed, member.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => (allowed ? memberRows(state, member.id) : []), [allowed, state, member.id]);
  if (!allowed)
    return (
      <FinCard>
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-[#1B2A4E]" data-mg-denied>
          <Lock className="h-4 w-4" />
          You cannot open this ledger. {actor.role === 'branch-treasurer' ? `Branch treasurers open ${ledgerName(actor.branchId!)} members only.` : ''}
        </p>
      </FinCard>
    );

  const t = totals(state, member.id, YEAR);
  const plan = state.duesPlans[0];
  const upTo = plan ? paidUpTo(state, member.id, plan, DEMO_TODAY) : null;
  const mine = pledges.filter((p) => resolveId(state, p.personId) === resolveId(state, member.id));
  const pledged = mine.reduce((a, p) => a + pledgeAmount(state, p), 0);
  const paid = mine.reduce((a, p) => a + pledgePaid(state, p), 0);
  const years = [...new Set([YEAR, ...rows.map((r) => r.date.slice(0, 4))])].sort().reverse();
  const shown = filterRows(rows, { purpose: tab === 'all' ? undefined : tab, year });
  const open = rows.find((r) => r.id === openId);
  const openEntry = open?.line ? entries.find((e) => e.id === open.line!.incomeId) ?? null : null;

  const statement = () => {
    const [from, to] = [`${year}-01-01`, `${year}-12-31`];
    const r = run(recordStatement(read(), member.id, from, to, actor, ctx(), nowAt()));
    if (!r.ok) return;
    printGivingStatement({ church: receipts.header, signatory, member: member.name, membershipNo: member.membershipNo || undefined, branch: member.branch && ledgerName(member.branch), ...statementSheet(state, member.id, from, to, { pledges, campaigns }) });
    logAudit('View individual giving', `${member.name} · statement ${year}`, actor.name);
  };

  return (
    <div className="space-y-6" data-mg-ledger={member.id}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate('/finance/member-giving/ledgers')} aria-label="Back to search" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE0E6] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h2 className="text-[18px] font-bold text-[#1B2A4E]">{member.name}</h2>
            <p className="text-[12.5px] text-[#5C636B]">{[member.membershipNo, member.phone, member.branch && ledgerName(member.branch)].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={statement} className={`${secondaryButton} inline-flex items-center gap-1.5`} data-mg-statement><Download className="h-4 w-4" />Statement</button>
          <button type="button" onClick={() => setAdding(true)} className={`${primaryButton} inline-flex items-center gap-1.5`} data-mg-add><Plus className="h-4 w-4" />Add a payment</button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiTile icon={<HandCoins />} value={fmtGhs(t.tithe)} label={`Tithes in ${YEAR}`} />
        <KpiTile icon={<HeartHandshake />} value={upTo ? monthName(upTo) : 'Not paid'} label="Welfare dues paid up to" />
        <KpiTile icon={<Target />} value={mine.length ? `${fmtGhs(paid)}` : 'None'} label={mine.length ? `Pledges paid · ${fmtGhs(Math.max(0, pledged - paid))} left to give` : 'Pledges'} />
      </div>

      <FinCard
        title="Ledger"
        action={
          <select aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} className={`${inputClass} h-10 w-auto!`}>
            {years.map((y) => <option key={y}>{y}</option>)}
          </select>
        }
      >
        <div className="mb-4 inline-flex rounded-full bg-[#F2F4F8] p-1" role="tablist">
          {TABS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} className={`h-9 rounded-full px-4 text-[12.5px] font-bold ${tab === x.id ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E]'}`} data-mg-tab={x.id}>
              {x.label}
            </button>
          ))}
        </div>
        {shown.length ? (
          <div className="-mx-6 overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className="border-b border-[#EEF1F6] text-left text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                  <th className="py-2 pl-6 pr-3">Date paid</th>
                  <th className="py-2 pr-3">For</th>
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Entered by</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-6">Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const item = r.line ?? r.submission?.items[0];
                  return (
                    <tr key={r.id} onClick={() => setOpenId(r.id)} className="cursor-pointer border-b border-[#EEF1F6] hover:bg-[#F7F8FB]" data-mg-line={r.status}>
                      <td className="py-3 pl-6 pr-3 text-[#363F48]">{fmtDate(r.date)}</td>
                      <td className="py-3 pr-3 text-[#1B2A4E]">
                        <span className="font-semibold">{r.correction ? 'Correction · ' : ''}{r.purposes.map((p) => PURPOSE_WORDS[p]).join(' + ')}</span>
                        {item && r.purposes.length === 1 && <span className="text-[#5C636B]"> · {forWords(item, pledges, campaigns)}</span>}
                      </td>
                      <td className="py-3 pr-3 text-[#363F48]">{METHOD_WORDS[r.method]}</td>
                      <td className="py-3 pr-3 text-[#363F48]">{r.line ? (r.line.source === 'portal' ? 'Member, confirmed' : 'Finance') : 'Member'}</td>
                      <td className={`py-3 pr-3 text-right font-bold tabular-nums ${r.counts ? 'text-[#1B2A4E]' : 'text-[#8A919A]'}`}>{fmtGhs(r.amount)}</td>
                      <td className="py-3 pr-6"><Pill status={r.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[13px] text-[#5C636B]">No entries for {year}.</p>
        )}
        <p className="mt-3 text-[12px] text-[#5C636B]">Only confirmed entries count in totals. Corrections are made by reversal, which a second person approves.</p>
      </FinCard>

      {open?.submission && !open.line && <SubmissionDrawer key={open.id} sub={open.submission} actor={actor} onClose={() => setOpenId(null)} onDone={showToast} />}
      {open?.line && <EntryDrawer entry={openEntry} onClose={() => setOpenId(null)} onDone={showToast} />}
      {adding && <AddPayment actor={actor} member={member} onClose={() => setAdding(false)} onDone={showToast} />}
      <FinanceToast message={toast} />
    </div>
  );
}

const METHODS: PayMethod[] = ['cash', 'momo', 'bank', 'card', 'link'];

/** For a member with no phone, or who paid in person. Posted at once (finance is the one checking). */
/** A statement line being linked to this member (Reconciliation): its date, amount, reference and account are fixed. */
export interface LineToLink {
  key: string;
  date: string;
  amount: number;
  reference: string;
  method: PayMethod;
  branch: LedgerId;
}

export function AddPayment({ actor, member, line, onClose, onDone }: { actor: Actor; member: Member; line?: LineToLink; onClose: () => void; onDone: (m: string) => void }) {
  const { state, ctx, run, read } = useLedger();
  const [drafts, setDrafts] = useState<Draft[]>([line ? { ...blankDraft(), amount: (line.amount / 100).toFixed(2), month: line.date.slice(0, 7), months: [line.date.slice(0, 7)] } : blankDraft()]);
  const [method, setMethod] = useState<PayMethod>(line?.method ?? 'cash');
  const [date, setDate] = useState(line?.date ?? DEMO_TODAY);
  const [branch, setBranch] = useState<LedgerId>(line?.branch ?? actor.branchId ?? member.branch ?? 'hq');
  const [reference, setReference] = useState(line?.reference ?? '');
  const [envelope, setEnvelope] = useState('');
  const [error, setError] = useState('');
  const items = drafts.map(fromDraft);
  const total = items.reduce((a, i) => a + i.amount, 0);
  const save = () => {
    const input = { memberId: member.id, memberName: member.name, branchId: branch, method, datePaid: date, items, total, reference: ONLINE.includes(method) ? reference.trim() || undefined : undefined, envelope: method === 'cash' ? envelope.trim() || undefined : undefined };
    if (line && total !== line.amount) return setError(`The parts must add up to the statement amount, ${fmtGhs(line.amount)}.`);
    const r = run(line ? linkLine(read(), line.key, input, actor, ctx(), nowAt()) : addForMember(read(), input, actor, ctx(), nowAt()));
    if (!r.ok) return setError(r.why);
    onDone(`Recorded ${fmtGhs(total)} for ${member.name}`);
    onClose();
  };
  return (
    <FinanceDrawer
      open
      title={line ? 'Link to member' : 'Add a payment'}
      subtitle={`${member.name} · posted to the ledger and ${ledgerName(branch)} income`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="button" onClick={save} className={primaryButton} data-mg-add-save>Save {total > 0 ? fmtGhs(total) : ''}</button>
        </>
      }
    >
      <div className="space-y-4">
        <ItemsEditor value={drafts} onChange={setDrafts} memberId={member.id} state={state} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ap-method" className={labelClass}>Method</label>
            <select id="ap-method" value={method} disabled={!!line} onChange={(e) => setMethod(e.target.value as PayMethod)} className={inputClass}>
              {METHODS.map((m) => <option key={m} value={m}>{METHOD_WORDS[m]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ap-date" className={labelClass}>Date paid</label>
            <input id="ap-date" type="date" max={DEMO_TODAY} value={date} disabled={!!line} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="ap-branch" className={labelClass}>Branch</label>
            <select id="ap-branch" value={branch} disabled={actor.role === 'branch-treasurer' || !!line} onChange={(e) => setBranch(e.target.value as LedgerId)} className={inputClass}>
              {LEDGERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          {ONLINE.includes(method) ? (
            <div>
              <label htmlFor="ap-ref" className={labelClass}>Reference</label>
              <input id="ap-ref" value={reference} disabled={!!line} onChange={(e) => setReference(e.target.value)} className={inputClass} />
            </div>
          ) : (
            <div>
              <label htmlFor="ap-env" className={labelClass}>Envelope or receipt <span className="font-medium text-[#8A919A]">(optional)</span></label>
              <input id="ap-env" value={envelope} onChange={(e) => setEnvelope(e.target.value)} className={inputClass} />
            </div>
          )}
        </div>
        <dl className="rounded-2xl bg-[#F7F8FB] px-4 py-1">
          <Row k="Total" v={fmtGhs(total)} />
          <Row k="Parts" v={items.length} />
        </dl>
        {errorText(error)}
      </div>
    </FinanceDrawer>
  );
}
