import { ReactNode, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, BarChart3, CheckCheck, GitCompareArrows, HeartHandshake, Clock, Copy, Inbox, ListChecks, LucideIcon, MessageCircleQuestion, Users } from 'lucide-react';
import { FinanceToast } from '../../components/finance/FinanceRecordActions';
import { inputClass, primaryButton } from '../../components/finance/financeForm';
import { FinCard, FinanceHeroCard, KpiTile, useToast } from '../../components/finance/financeUi';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, LEDGERS, LedgerId, fmtDate, fmtGhs, ledgerName } from '../../data/financeData';
import { ledgerActor } from '../../ledger/actors';
import { ageDays, confirm, inScope, isLive, isOwn, possibleDuplicates } from '../../ledger/rules';
import { statementFor, statementMatches } from '../../ledger/statement';
import { nowAt } from '../../ledger/store';
import { Actor, METHOD_WORDS, PURPOSE_WORDS, PayMethod, Purpose } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { useSettingValue } from '../../settings/useProcessRules';
import { MemberLedgers } from './MemberLedgers';
import { GivingReports } from './GivingReports';
import { Reconciliation } from './Reconciliation';
import { WelfareDues } from './WelfareDues';
import { Pill, SubmissionDrawer, purposesOf } from './parts';

type Section = 'confirm' | 'ledgers' | 'dues' | 'reconcile' | 'reports';
const MENU: { id: Section; label: string; path: string; icon: LucideIcon }[] = [
  { id: 'confirm', label: 'Payments to confirm', path: '/finance/member-giving', icon: Inbox },
  { id: 'ledgers', label: 'Member ledgers', path: '/finance/member-giving/ledgers', icon: Users },
  { id: 'dues', label: 'Welfare dues', path: '/finance/member-giving/dues', icon: HeartHandshake },
  { id: 'reconcile', label: 'Reconciliation', path: '/finance/member-giving/reconcile', icon: GitCompareArrows },
  { id: 'reports', label: 'Reports', path: '/finance/member-giving/reports', icon: BarChart3 },
];

/** Finance > Member giving: the side submenu and the section. Only treasurers who may see giver names open it. */
export function MemberGivingPage({ section }: { section: Section }) {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const actor = ledgerActor(roleId, role.personaName);
  const { memberId } = useParams();
  if (actor.role !== 'branch-treasurer' && actor.role !== 'hq-finance') return <Navigate to="/finance" replace />;
  return (
    <div className="pb-10" data-member-giving-desk>
      <FinanceHeroCard
        title="Member giving"
        subtitle={actor.role === 'branch-treasurer' ? `Payments members logged for ${ledgerName(actor.branchId!)}, and each member's ledger.` : 'Payments members logged in every branch, and each member’s ledger.'}
        tooltip="A member's log is a claim. It counts in the ledger, the branch's income and reports only once finance confirms it."
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Member giving" className="lg:sticky lg:top-4 lg:self-start">
          <ul className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
            {MENU.map((m) => {
              const on = m.id === section;
              return (
                <li key={m.id} className="shrink-0">
                  <button type="button" aria-current={on ? 'page' : undefined} onClick={() => navigate(m.path)} className={`flex h-11 w-full items-center gap-2.5 rounded-xl px-3.5 text-left text-[13.5px] font-bold ${on ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E] hover:bg-[#F2F4F8]'}`} data-mg-menu={m.id}>
                    <m.icon className="h-4 w-4 shrink-0" />
                    {m.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="min-w-0">{section === 'confirm' ? <PaymentsToConfirm actor={actor} /> : section === 'dues' ? <WelfareDues actor={actor} /> : section === 'reconcile' ? <Reconciliation actor={actor} /> : section === 'reports' ? <GivingReports actor={actor} /> : <MemberLedgers actor={actor} memberId={memberId} />}</div>
      </div>
    </div>
  );
}

type Show = 'open' | 'Waiting' | 'Need more details' | 'duplicates' | 'old';

/** B1: what members logged, waiting for finance to check. */
function PaymentsToConfirm({ actor }: { actor: Actor }) {
  const { entries } = useFinance();
  const { state, ctx, run, read } = useLedger();
  const flagDays = useSettingValue<number>('finance.givingFlagDays') ?? 3;
  const [toast, showToast] = useToast();
  const [show, setShow] = useState<Show>('open');
  const [branch, setBranch] = useState<LedgerId | ''>('');
  const [purpose, setPurpose] = useState<Purpose | ''>('');
  const [method, setMethod] = useState<PayMethod | ''>('');
  const [from, setFrom] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const mine = useMemo(() => state.submissions.filter((x) => isLive(x) && inScope(actor, x.branchId)), [state, actor]);
  const dupIds = useMemo(() => new Set(possibleDuplicates(state, ctx()).map((x) => x.id)), [state, ctx]);
  const old = mine.filter((x) => ageDays(x, DEMO_TODAY) > flagDays);
  // Exact statement matches (amount and reference) are the only ones that may be confirmed together.
  const exact = useMemo(() => new Set(mine.filter((x) => statementMatches(x, statementFor(x, entries, state)).exact.length > 0).map((x) => x.id)), [mine, entries, state]);
  const rows = mine
    .filter((x) => (show === 'open' ? true : show === 'duplicates' ? dupIds.has(x.id) : show === 'old' ? ageDays(x, DEMO_TODAY) > flagDays : x.status === show))
    .filter((x) => (!branch || x.branchId === branch) && (!purpose || x.items.some((i) => i.purpose === purpose)) && (!method || x.method === method) && (!from || x.datePaid >= from))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const batch = picked.filter((id) => rows.some((r) => r.id === id) && exact.has(id));
  const open = state.submissions.find((x) => x.id === openId);

  const confirmBatch = () => {
    let ok = 0;
    const why: string[] = [];
    for (const id of batch) {
      const r = run(confirm(read(), id, actor, ctx(), nowAt()));
      if (r.ok) ok++;
      else why.push(r.why);
    }
    setPicked([]);
    showToast(`${ok} confirmed${why.length ? ` · ${why.length} left to check one by one` : ''}`);
  };
  const tile = (id: Show, icon: ReactNode, value: number, label: string) => (
    <button type="button" onClick={() => setShow(show === id ? 'open' : id)} aria-pressed={show === id} className={`rounded-2xl text-left ${show === id ? 'ring-2 ring-[#1B2A4E]' : ''}`} data-mg-count={id}>
      <KpiTile icon={icon} value={String(value)} label={label} />
    </button>
  );
  const select = `${inputClass} h-10 w-auto! min-w-0`;
  const allBranches = actor.role === 'hq-finance';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tile('Waiting', <Clock />, mine.filter((x) => x.status === 'Waiting').length, 'Waiting')}
        {tile('Need more details', <MessageCircleQuestion />, mine.filter((x) => x.status === 'Need more details').length, 'Need details')}
        {tile('duplicates', <Copy />, mine.filter((x) => dupIds.has(x.id)).length, 'Possible duplicates')}
        {tile('old', <AlertTriangle />, old.length, `Waiting over ${flagDays} days`)}
      </div>

      <FinCard
        title="Payments to confirm"
        action={
          <button type="button" disabled={!batch.length} onClick={confirmBatch} className={`${primaryButton} inline-flex items-center gap-1.5`} title="Only payments whose amount and reference match a statement line" data-mg-batch>
            <CheckCheck className="h-4 w-4" />
            Confirm {batch.length || ''} matched
          </button>
        }
      >
        <div className="mb-4 flex flex-wrap gap-2">
          {actor.role === 'hq-finance' && (
            <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value as LedgerId | '')} className={select}>
              <option value="">All branches</option>
              {LEDGERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          )}
          <select aria-label="Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value as Purpose | '')} className={select}>
            <option value="">Any purpose</option>
            {(Object.keys(PURPOSE_WORDS) as Purpose[]).map((p) => <option key={p} value={p}>{PURPOSE_WORDS[p]}</option>)}
          </select>
          <select aria-label="Method" value={method} onChange={(e) => setMethod(e.target.value as PayMethod | '')} className={select}>
            <option value="">Any method</option>
            {(Object.keys(METHOD_WORDS) as PayMethod[]).map((m) => <option key={m} value={m}>{METHOD_WORDS[m]}</option>)}
          </select>
          <select aria-label="Status" value={show} onChange={(e) => setShow(e.target.value as Show)} className={select}>
            <option value="open">Waiting and need details</option>
            <option value="Waiting">Waiting</option>
            <option value="Need more details">Need details</option>
            <option value="duplicates">Possible duplicates</option>
            <option value="old">Waiting over {flagDays} days</option>
          </select>
          <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[#5C636B]">
            Paid from
            <input type="date" value={from} max={DEMO_TODAY} onChange={(e) => setFrom(e.target.value)} className={select} aria-label="Paid from" />
          </label>
        </div>

        {rows.length ? (
          <div className="-mx-6 overflow-x-auto">
            <table className="w-full min-w-[880px] text-[13px]" data-mg-table>
              <thead>
                <tr className="border-b border-[#EEF1F6] text-left text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                  <th className="w-10 py-2 pl-6"><span className="sr-only">Pick</span></th>
                  <th className="py-2 pr-3">Member</th>
                  <th className="py-2 pr-3">For</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Reference</th>
                  <th className="py-2 pr-3">Date paid</th>
                  {allBranches && <th className="py-2 pr-3">Branch</th>}
                  <th className="py-2 pr-6">Age</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => {
                  const age = ageDays(x, DEMO_TODAY);
                  const canPick = exact.has(x.id) && !isOwn(state, actor, x.memberId, x.memberName);
                  return (
                    <tr key={x.id} onClick={() => setOpenId(x.id)} className="cursor-pointer border-b border-[#EEF1F6] hover:bg-[#F7F8FB]" data-mg-row={x.id}>
                      <td className="py-3 pl-6" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" disabled={!canPick} checked={picked.includes(x.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, x.id] : picked.filter((p) => p !== x.id))} aria-label={`Pick ${x.memberName}`} title={canPick ? 'Matches a statement line' : 'No exact statement match: check it on its own'} className="h-4 w-4 accent-[#2B4373]" data-mg-pick />
                      </td>
                      <td className="py-3 pr-3">
                        <span className="font-bold text-[#1B2A4E]">{x.memberName}</span>
                        <span className="mt-0.5 flex flex-wrap gap-1">
                          {x.status !== 'Waiting' && <Pill status={x.status} />}
                          {dupIds.has(x.id) && <span className="rounded-full bg-[#B03A33]/10 px-2 py-0.5 text-[11px] font-bold text-[#B03A33]">Possible duplicate</span>}
                          {exact.has(x.id) && <span className="rounded-full bg-[#3BA776]/12 px-2 py-0.5 text-[11px] font-bold text-[#2C7D58]">On statement</span>}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-[#363F48]">{purposesOf(x.items)}</td>
                      <td className="whitespace-nowrap py-3 pr-3 text-right font-bold tabular-nums text-[#1B2A4E]">{fmtGhs(x.total)}</td>
                      <td className="whitespace-nowrap py-3 pr-3 text-[#363F48]">{METHOD_WORDS[x.method]}</td>
                      <td className="py-3 pr-3 tabular-nums text-[#363F48]">{x.reference ?? '—'}</td>
                      <td className="whitespace-nowrap py-3 pr-3 text-[#363F48]">{fmtDate(x.datePaid)}</td>
                      {allBranches && <td className="whitespace-nowrap py-3 pr-3 text-[#363F48]">{ledgerName(x.branchId)}</td>}
                      <td className={`whitespace-nowrap py-3 pr-6 font-semibold ${age > flagDays ? 'text-[#B03A33]' : 'text-[#363F48]'}`}>{age === 0 ? 'Today' : `${age} ${age === 1 ? 'day' : 'days'}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-[13px] text-[#5C636B]"><ListChecks className="h-4 w-4" />Nothing to check here.</p>
        )}
      </FinCard>

      {open && <SubmissionDrawer key={open.id} sub={open} actor={actor} onClose={() => setOpenId(null)} onDone={showToast} />}
      <FinanceToast message={toast} />
    </div>
  );
}
