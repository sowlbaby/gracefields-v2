import { ReactNode, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarCheck, CircleSlash, HandCoins, Info, Pencil, Search, TrendingUp, Users } from 'lucide-react';
import { FinanceToast } from '../../components/finance/FinanceRecordActions';
import { AmountInput, FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton, secondaryButton } from '../../components/finance/financeForm';
import { FinCard, KpiTile, useToast } from '../../components/finance/financeUi';
import { DEMO_TODAY, LEDGERS, LedgerId, fmtGhs, ledgerName, parseGhs } from '../../data/financeData';
import { OFTEN_MONTHS, canManageDues, changeRate, duesCollected, duesRow, endExemption, exemptMember, inScope, paysDues, rateFor, savePlan } from '../../ledger/rules';
import { nowAt } from '../../ledger/store';
import { Actor, DuesOften, DuesPlan } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { monthName } from '../../ledger/view';
import { Member, useDirectory } from './MemberLedgers';
import { Row } from './parts';

const THIS_MONTH = DEMO_TODAY.slice(0, 7);
const YEAR = THIS_MONTH.slice(0, 4);
type Show = 'all' | 'behind' | 'up' | 'exempt';

/**
 * B4: the dues plan, who pays and how far each member is, and exemptions. Dues are only a record:
 * they never decide who receives welfare help, which stays with the welfare and expense process.
 */
export function WelfareDues({ actor }: { actor: Actor }) {
  const navigate = useNavigate();
  const { state, ctx, run, read } = useLedger();
  const directory = useDirectory();
  const [toast, showToast] = useToast();
  const [branch, setBranch] = useState<LedgerId | ''>('');
  const [show, setShow] = useState<Show>('all');
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [excusing, setExcusing] = useState<Member | null>(null);
  const plan = state.duesPlans[0];

  const payers = useMemo(() => (plan ? directory.filter((m) => paysDues(plan, m.branch, m.age) && (actor.role !== 'branch-treasurer' || (m.branch && inScope(actor, m.branch)))) : []), [directory, plan, actor]);
  const rows = useMemo(() => (plan ? payers.map((m) => ({ m, d: duesRow(state, m.id, plan, DEMO_TODAY) })) : []), [payers, state, plan]);
  if (!plan) return <FinCard title="Welfare dues"><p className="text-[13px] text-[#5C636B]">No dues plan yet.</p></FinCard>;

  const inBranch = rows.filter((r) => !branch || r.m.branch === branch);
  const q = query.trim().toLowerCase();
  const shown = inBranch
    .filter((r) => (show === 'all' ? true : show === 'exempt' ? r.d.exempt : show === 'behind' ? !r.d.exempt && r.d.left > 0 : !r.d.exempt && r.d.left === 0))
    .filter((r) => !q || r.m.name.toLowerCase().includes(q) || r.m.membershipNo.toLowerCase().includes(q))
    .sort((a, b) => b.d.left - a.d.left || a.m.name.localeCompare(b.m.name));
  const money = duesCollected(state, plan, inBranch.map((r) => r.m.id), YEAR, DEMO_TODAY);
  const rate = rateFor(plan, THIS_MONTH);
  const hq = canManageDues(actor);
  const tile = (id: Show, icon: ReactNode, value: string, label: string) => (
    <button type="button" onClick={() => setShow(show === id ? 'all' : id)} aria-pressed={show === id} className={`rounded-2xl text-left ${show === id ? 'ring-2 ring-[#1B2A4E]' : ''}`} data-wd-count={id}>
      <KpiTile icon={icon} value={value} label={label} />
    </button>
  );

  return (
    <div className="space-y-6" data-wd>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tile('all', <Users />, String(inBranch.length), 'Members who pay')}
        {tile('up', <CalendarCheck />, String(inBranch.filter((r) => !r.d.exempt && r.d.left === 0).length), 'Up to date')}
        {tile('behind', <HandCoins />, String(inBranch.filter((r) => !r.d.exempt && r.d.left > 0).length), 'Months left to pay')}
        {tile('exempt', <CircleSlash />, String(inBranch.filter((r) => r.d.exempt).length), 'Not required now')}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <FinCard
          title={plan.name}
          action={
            hq && (
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(true)} className={`${ghostButton} inline-flex items-center gap-1.5`} data-wd-edit><Pencil className="h-4 w-4" />Edit</button>
                <button type="button" onClick={() => setRating(true)} className={secondaryButton} data-wd-rate>Change rate</button>
              </div>
            )
          }
        >
          <dl>
            <Row k="Now" v={`${fmtGhs(rate)} a month`} />
            <Row k="Covers" v={plan.covers || '—'} />
            <Row k="Members pay" v={plan.often && plan.often !== 'Monthly' ? `${plan.often} (${OFTEN_MONTHS[plan.often]} months at a time)` : 'Monthly'} />
            <Row k="Who pays" v={`Members aged ${plan.minAge ?? 18} and over · ${plan.branches === 'all' ? 'Whole church' : plan.branches.map(ledgerName).join(', ')}`} />
            <Row k="Started" v={monthName(plan.start)} />
          </dl>
          <h4 className="mt-4 text-[13px] font-bold text-[#1B2A4E]">Rates</h4>
          <ul className="mt-1 space-y-1 text-[12.5px] text-[#363F48]" data-wd-rates>
            {[...plan.rates].sort((a, b) => a.from.localeCompare(b.from)).map((r) => (
              <li key={r.from}>From {monthName(r.from)}: <span className="font-bold tabular-nums">{fmtGhs(r.amount)}</span> a month{r.from > THIS_MONTH ? ' (coming)' : ''}</li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-[#5C636B]">A rate change starts from a chosen month. Months before it keep their rate.</p>
        </FinCard>

        <FinCard title={`${YEAR} so far`}>
          <div className="flex items-center gap-3">
            <TrendingUp className="h-5 w-5 text-[#2B4373]" />
            <p className="text-[22px] font-bold tabular-nums text-[#1B2A4E]" data-wd-collected>{fmtGhs(money.collected)}</p>
          </div>
          <p className="text-[12.5px] text-[#5C636B]">collected of {fmtGhs(money.expected)} expected{branch ? ` in ${ledgerName(branch)}` : ''}</p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#EEF1F6]" role="progressbar" aria-label="Collected against expected" aria-valuenow={money.expected ? Math.round((money.collected / money.expected) * 100) : 0} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${money.expected ? Math.min(100, (money.collected / money.expected) * 100) : 0}%` }} />
          </div>
          <p className="mt-3 text-[12px] text-[#5C636B]">Confirmed payments only, for months due up to {monthName(THIS_MONTH)}. Excused months are not expected.</p>
        </FinCard>
      </div>

      <p className="flex items-start gap-2 rounded-2xl bg-[#E8ECF5] px-4 py-3 text-[12.5px] font-semibold text-[#1B2A4E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Dues never decide who receives welfare help. Support requests and payouts stay with the welfare and expense process.
      </p>

      <FinCard title="Members">
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or membership number" aria-label="Search members" className={`${inputClass} h-10 w-64! pl-9`} data-wd-search />
          </div>
          {actor.role === 'hq-finance' && (
            <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value as LedgerId | '')} className={`${inputClass} h-10 w-auto!`}>
              <option value="">All branches</option>
              {LEDGERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          )}
          <select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value as Show)} className={`${inputClass} h-10 w-auto!`}>
            <option value="all">Everyone</option>
            <option value="behind">Months left to pay</option>
            <option value="up">Up to date</option>
            <option value="exempt">Not required now</option>
          </select>
        </div>
        {shown.length ? (
          <div className="-mx-6 overflow-x-auto">
            <table className="w-full min-w-[820px] text-[13px]" data-wd-table>
              <thead>
                <tr className="border-b border-[#EEF1F6] text-left text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                  <th className="py-2 pl-6 pr-3">Member</th>
                  <th className="py-2 pr-3">Branch</th>
                  <th className="py-2 pr-3">Paid up to</th>
                  <th className="py-2 pr-3 text-right">Paid in {YEAR}</th>
                  <th className="py-2 pr-3 text-right">Months left</th>
                  <th className="py-2 pr-3 text-right">Still to pay</th>
                  <th className="py-2 pr-6"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ m, d }) => (
                  <tr key={m.id} className="border-b border-[#EEF1F6]" data-wd-row={m.id}>
                    <td className="py-3 pl-6 pr-3">
                      <button type="button" onClick={() => navigate(`/finance/member-giving/ledgers/${encodeURIComponent(m.id)}`)} className="text-left font-bold text-[#1B2A4E] hover:underline">{m.name}</button>
                      {d.exempt && <span className="ml-2 rounded-full bg-[#EEF1F6] px-2 py-0.5 text-[11px] font-bold text-[#5C636B]">Not required{d.exemption?.to ? ` to ${monthName(d.exemption.to)}` : ''}</span>}
                      {d.waiting > 0 && <span className="ml-2 rounded-full bg-[#F0A23B]/15 px-2 py-0.5 text-[11px] font-bold text-[#8A5A12]">{d.waiting} waiting</span>}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-[#363F48]">{m.branch ? ledgerName(m.branch) : '—'}</td>
                    <td className="whitespace-nowrap py-3 pr-3 text-[#363F48]">{d.upTo ? monthName(d.upTo) : 'Not yet'}</td>
                    <td className="py-3 pr-3 text-right tabular-nums text-[#363F48]">{d.paidThisYear}</td>
                    <td className={`py-3 pr-3 text-right font-bold tabular-nums ${d.left ? 'text-[#8A5A12]' : 'text-[#2C7D58]'}`}>{d.exempt ? '—' : d.left}</td>
                    <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums text-[#1B2A4E]">{d.exempt ? '—' : fmtGhs(d.owing)}</td>
                    <td className="py-3 pr-6 text-right">
                      <button type="button" onClick={() => setExcusing(m)} className="text-[12.5px] font-bold text-[#2B4373] hover:underline" data-wd-excuse={m.id}>{d.exempt ? 'Exemption' : 'Excuse'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[13px] text-[#5C636B]">No members here.</p>
        )}
      </FinCard>

      {rating && <RateDrawer plan={plan} onClose={() => setRating(false)} onSave={(from, amount) => { const r = run(changeRate(read(), plan.id, from, amount, actor, nowAt(), DEMO_TODAY)); if (r.ok) { showToast(`${fmtGhs(amount)} a month from ${monthName(from)}`); setRating(false); } return r.ok ? '' : r.why; }} />}
      {editing && <PlanDrawer plan={plan} onClose={() => setEditing(false)} onSave={(input) => { const r = run(savePlan(read(), { ...input, id: plan.id }, actor, nowAt(), DEMO_TODAY)); if (r.ok) { showToast('Plan saved'); setEditing(false); } return r.ok ? '' : r.why; }} />}
      {excusing && (
        <ExcuseDrawer
          member={excusing}
          plan={plan}
          current={duesRow(state, excusing.id, plan, DEMO_TODAY).exemption}
          upcoming={state.exemptions.filter((e) => e.memberId === excusing.id && e.planId === plan.id)}
          onClose={() => setExcusing(null)}
          onExcuse={(from, to, reason) => { const r = run(exemptMember(read(), { memberId: excusing.id, planId: plan.id, from, to, reason }, actor, ctx(), nowAt())); if (r.ok) { showToast(`${excusing.name}: dues not required from ${monthName(from)}`); setExcusing(null); } return r.ok ? '' : r.why; }}
          onEnd={(id, last) => { const r = run(endExemption(read(), id, last, actor, ctx(), nowAt())); if (r.ok) { showToast(`${excusing.name} pays again from ${monthName(nextMonth(last))}`); setExcusing(null); } return r.ok ? '' : r.why; }}
        />
      )}
      <FinanceToast message={toast} />
    </div>
  );
}

const nextMonth = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
};

function RateDrawer({ plan, onClose, onSave }: { plan: DuesPlan; onClose: () => void; onSave: (from: string, amount: number) => string }) {
  const [from, setFrom] = useState(nextMonth(THIS_MONTH));
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  return (
    <FinanceDrawer open title="Change the rate" subtitle={plan.name} onClose={onClose} footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={() => setError(onSave(from, parseGhs(amount) ?? 0))} className={primaryButton} data-wd-rate-save>Save</button></>}>
      <div className="space-y-4">
        <div>
          <label htmlFor="wd-from" className={labelClass}>From which month</label>
          <input id="wd-from" type="month" min={THIS_MONTH} value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} data-wd-from />
        </div>
        <div>
          <label htmlFor="wd-amount" className={labelClass}>New amount a month</label>
          <AmountInput id="wd-amount" value={amount} onChange={setAmount} />
        </div>
        <p className="rounded-xl bg-[#F7F8FB] px-3 py-2 text-[12.5px] text-[#363F48]">Months before {from ? monthName(from) : 'it'} keep {fmtGhs(rateFor(plan, THIS_MONTH))} or the rate they had. Members see the new rate before it starts.</p>
        {errorText(error)}
      </div>
    </FinanceDrawer>
  );
}

function PlanDrawer({ plan, onClose, onSave }: { plan: DuesPlan; onClose: () => void; onSave: (input: { name: string; covers: string; branches: DuesPlan['branches']; often: DuesOften; minAge: number }) => string }) {
  const [name, setName] = useState(plan.name);
  const [covers, setCovers] = useState(plan.covers);
  const [often, setOften] = useState<DuesOften>(plan.often ?? 'Monthly');
  const [minAge, setMinAge] = useState(String(plan.minAge ?? 18));
  const [whole, setWhole] = useState(plan.branches === 'all');
  const [branches, setBranches] = useState<LedgerId[]>(plan.branches === 'all' ? [] : plan.branches);
  const [error, setError] = useState('');
  const save = () => setError(onSave({ name, covers, often, minAge: Number(minAge), branches: whole ? 'all' : branches }));
  return (
    <FinanceDrawer open title="Edit plan" onClose={onClose} footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={save} className={primaryButton} data-wd-plan-save>Save</button></>}>
      <div className="space-y-4">
        <div>
          <label htmlFor="wd-name" className={labelClass}>Name</label>
          <input id="wd-name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="wd-covers" className={labelClass}>What it covers</label>
          <input id="wd-covers" value={covers} onChange={(e) => setCovers(e.target.value)} className={inputClass} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="wd-often" className={labelClass}>Members pay</label>
            <select id="wd-often" value={often} onChange={(e) => setOften(e.target.value as DuesOften)} className={inputClass}>
              {(Object.keys(OFTEN_MONTHS) as DuesOften[]).map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="wd-age" className={labelClass}>From age</label>
            <input id="wd-age" inputMode="numeric" value={minAge} onChange={(e) => setMinAge(e.target.value.replace(/\D/g, ''))} className={inputClass} />
          </div>
        </div>
        <fieldset className="space-y-2">
          <legend className={labelClass}>Who pays</legend>
          <label className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]"><input type="radio" checked={whole} onChange={() => setWhole(true)} className="accent-[#2B4373]" />Whole church</label>
          <label className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]"><input type="radio" checked={!whole} onChange={() => setWhole(false)} className="accent-[#2B4373]" />Chosen branches</label>
          {!whole && (
            <div className="flex flex-wrap gap-2 pl-6">
              {LEDGERS.map((l) => (
                <button key={l.id} type="button" aria-pressed={branches.includes(l.id)} onClick={() => setBranches((all) => (all.includes(l.id) ? all.filter((x) => x !== l.id) : [...all, l.id]))} className={`h-9 rounded-full px-3 text-[12.5px] font-bold ${branches.includes(l.id) ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] text-[#1B2A4E]'}`}>
                  {l.name}
                </button>
              ))}
            </div>
          )}
        </fieldset>
        <p className="text-[12px] text-[#5C636B]">The amount changes with Change rate, from a chosen month, so past months are never altered.</p>
        {errorText(error)}
      </div>
    </FinanceDrawer>
  );
}

function ExcuseDrawer({ member, plan, current, upcoming, onClose, onExcuse, onEnd }: { member: Member; plan: DuesPlan; current?: { id: string; from: string; to?: string; reason: string; by: string }; upcoming: { id: string; from: string; to?: string; reason: string; by: string }[]; onClose: () => void; onExcuse: (from: string, to: string | undefined, reason: string) => string; onEnd: (id: string, last: string) => string }) {
  const [from, setFrom] = useState(THIS_MONTH);
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [last, setLast] = useState(THIS_MONTH);
  const [error, setError] = useState('');
  return (
    <FinanceDrawer
      open
      title={current ? 'Dues exemption' : 'Excuse from dues'}
      subtitle={`${member.name} · ${plan.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          {current ? (
            <button type="button" onClick={() => setError(onEnd(current.id, last))} className={primaryButton} data-wd-end>End after {monthName(last)}</button>
          ) : (
            <button type="button" onClick={() => setError(onExcuse(from, to || undefined, reason))} className={primaryButton} data-wd-excuse-save>Excuse</button>
          )}
        </>
      }
    >
      <div className="space-y-4" data-wd-drawer>
        {current ? (
          <>
            <dl className="rounded-2xl bg-[#F7F8FB] px-4 py-1">
              <Row k="Not required" v={`${monthName(current.from)} to ${current.to ? monthName(current.to) : 'until ended'}`} />
              <Row k="Reason (finance only)" v={current.reason} />
              <Row k="Set by" v={current.by} />
            </dl>
            <div>
              <label htmlFor="wd-last" className={labelClass}>Last month not required</label>
              <input id="wd-last" type="month" min={current.from} value={last} onChange={(e) => setLast(e.target.value)} className={inputClass} />
              <p className="mt-1 text-[12px] text-[#5C636B]">They pay again from the month after.</p>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="wd-ex-from" className={labelClass}>From</label>
                <input id="wd-ex-from" type="month" min={plan.start} value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} data-wd-ex-from />
              </div>
              <div>
                <label htmlFor="wd-ex-to" className={labelClass}>To <span className="font-medium text-[#8A919A]">(optional)</span></label>
                <input id="wd-ex-to" type="month" min={from} value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div>
              <label htmlFor="wd-reason" className={labelClass}>Reason</label>
              <input id="wd-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} placeholder="For example: out of work, studying" data-wd-reason />
              <p className="mt-1 text-[12px] text-[#5C636B]">Private: only finance sees it. The member sees “Not required”.</p>
            </div>
            {upcoming.length > 0 && <p className="text-[12px] text-[#5C636B]">Earlier: {upcoming.map((e) => `${monthName(e.from)} to ${e.to ? monthName(e.to) : 'until ended'}`).join('; ')}</p>}
          </>
        )}
        {errorText(error)}
      </div>
    </FinanceDrawer>
  );
}
