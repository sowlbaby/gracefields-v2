import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronRight, CloudOff, Download, Eye, EyeOff, HandCoins, HeartHandshake, Plus, Target } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, fmtDate, fmtGhs } from '../../data/financeData';
import { printStatement } from '../../components/finance/exportUtils';
import { useMyGiving } from '../../components/finance/MyGivingCard';
import { draftsFor, removeDraft, useDrafts } from '../../ledger/drafts';
import { exemptIn, paidUpTo, pledgeAmount, pledgePaid, rateFor, resolveId, totals } from '../../ledger/rules';
import { useLedgerState } from '../../ledger/store';
import { memberRows, monthName } from '../../ledger/view';
import { useMemberAccount } from '../../member/useMemberApp';
import { useSettingValue } from '../../settings/useProcessRules';
import { Button, EmptyState, FieldPattern, focusDark, focusLight } from '../../components/pwa';
import { card } from '../../components/member/memberUi';
import { EntrySheet, HIDDEN, Person, RowItem, useShowAmounts } from './givingUi';

const YEAR = DEMO_TODAY.slice(0, 4);
const THIS_MONTH = DEMO_TODAY.slice(0, 7);

/** The statement reference: year and membership number, so the Treasurer can find it. */
export const statementRef = (p: Person) => `ST-${YEAR}-${(p.membershipNo ?? p.id).replace(/[^A-Z0-9]/gi, '').slice(-8)}`;

/**
 * A1, T9: the member's own giving, after the PIN. Three tiles from confirmed entries only, one line when
 * something is waiting or needs details, and the last five entries. Amounts are hidden each time the app opens.
 */
export function GivingTab({ person }: { person: Person }) {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const { receipts, pledges } = useFinance();
  const g = useMyGiving(person);
  const state = useLedgerState();
  const canLog = useSettingValue<boolean>('portal.onlineGiving');
  useDrafts();
  const [show, setShow] = useShowAmounts();
  const [year, setYear] = useState(YEAR);
  const [openId, setOpenId] = useState<string | null>(null);
  const money = (v: number) => (show ? fmtGhs(v) : HIDDEN);

  const rows = useMemo(() => memberRows(state, person.id), [state, person.id]);
  const years = useMemo(() => [...new Set([YEAR, ...rows.map((r) => r.date.slice(0, 4))])].sort().reverse(), [rows]);
  const t = totals(state, person.id, year);
  const plan = state.duesPlans[0];
  const upTo = plan ? paidUpTo(state, person.id, plan, DEMO_TODAY) : null;
  const exempt = plan ? exemptIn(state, person.id, plan.id, THIS_MONTH) : false;
  const mine = pledges.filter((p) => resolveId(state, p.personId) === resolveId(state, person.id));
  const pledged = mine.reduce((s, p) => s + pledgeAmount(state, p), 0);
  const paid = mine.reduce((s, p) => s + pledgePaid(state, p), 0);
  const live = rows.filter((r) => r.status === 'Waiting' || r.status === 'Need more details');
  const asked = live.filter((r) => r.status === 'Need more details');
  const drafts = draftsFor(person.id);
  const open = rows.find((r) => r.id === openId);

  const attention = () => {
    const list = asked.length ? asked : live;
    navigate(list.length === 1 ? `/mobile/member?tab=ledger&open=${list[0].id}` : `/mobile/member?tab=ledger&status=${asked.length ? 'Need more details' : 'Waiting'}`);
  };
  const statement = () =>
    printStatement({
      church: receipts.header,
      member: person.fullName,
      membershipNo: person.membershipNo,
      year: YEAR,
      reference: statementRef(person),
      imported: g.imported ? fmtGhs(g.imported) : undefined,
      rows: [...g.gifts].reverse().map((e) => ({ date: fmtDate(e.date), category: e.category, method: e.method, amount: fmtGhs(e.amount) })),
      total: fmtGhs(g.total),
    });

  return (
    <div className="mx-auto max-w-xl space-y-5" data-member-giving>
      {/* T9: calm. One navy card with the year and the one lemon button. */}
      <section className="relative isolate overflow-hidden rounded-p-hero bg-p-navy p-5 text-p-on-navy" data-giving-total>
        <FieldPattern tone="navy" crop="hero" className="-z-10" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="text-p-title font-bold text-p-on-navy">My giving</h2>
            <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year" className={`h-11 rounded-full border border-white/25 bg-p-blue px-3 text-p-body font-bold text-p-on-navy ${focusDark}`} data-giving-year>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'Hide amounts' : 'Show amounts'} className={`p-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-p-blue text-p-on-navy ${focusDark}`} data-giving-show>
            {show ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
        <p className="mt-1 text-p-label font-medium text-p-on-navy-quiet">Confirmed by finance. Waiting payments are not counted.</p>
        <div className="mt-5 space-y-2">
          {canLog && <Button icon={Plus} onClick={() => navigate('/mobile/member?tab=log')} data-giving-log>Log a payment</Button>}
          <Button tone="white" icon={Download} onClick={statement} data-giving-statement>Statement</Button>
        </div>
      </section>

      <div className="grid gap-3 p-sm:grid-cols-3" data-giving-tiles>
        <Tile icon={HandCoins} soft="bg-p-soft-blue" label="Tithes" value={money(t.tithe)} detail={`Paid in ${year}`} onClick={() => navigate('/mobile/member?tab=ledger')} data="tithe" />
        <Tile icon={HeartHandshake} soft="bg-p-soft-amber" label="Welfare dues" value={exempt ? 'Not required' : upTo ? `Up to ${monthName(upTo)}` : 'Not paid yet'} detail={plan && !exempt ? `${fmtGhs(rateFor(plan, THIS_MONTH))} a month` : ''} onClick={() => navigate('/mobile/member?tab=ledger')} data="welfare" />
        <Tile icon={Target} soft="bg-p-soft-lemon" label="Pledges" value={mine.length ? `${money(paid)} of ${money(pledged)}` : 'No pledges'} detail={mine.length ? `Left to give ${money(Math.max(0, pledged - paid))}` : ''} onClick={() => navigate('/mobile/member?tab=pledges')} data="pledge" />
      </div>

      {(live.length > 0 || drafts.length > 0) && (
        <div className="space-y-2">
          {live.length > 0 && (
            <button type="button" onClick={attention} className={`p-press flex min-h-14 w-full items-center gap-3 rounded-p-card bg-p-wait-soft px-4 text-left ${focusLight}`} data-giving-attention>
              <AlertTriangle className="h-5 w-5 shrink-0 text-p-wait" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-p-body font-semibold text-p-navy">
                {asked.length ? `${asked.length} ${asked.length === 1 ? 'payment needs' : 'payments need'} more details` : `${live.length} ${live.length === 1 ? 'payment is' : 'payments are'} waiting for finance`}
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
            </button>
          )}
          {drafts.map((d) => (
            <div key={d.input.clientKey} className="flex min-h-14 items-center gap-3 rounded-p-card bg-p-soft-blue px-4 py-3" data-giving-draft>
              <CloudOff className="h-5 w-5 shrink-0 text-p-navy" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-p-body font-semibold text-p-navy">
                {d.error ? `A saved payment could not be sent: ${d.error}` : `${fmtGhs(d.input.total)} saved on this phone. It sends when you are back online.`}
              </span>
              {d.error && (
                <button type="button" onClick={() => removeDraft(d.input.clientKey)} className={`p-press min-h-11 shrink-0 rounded-full px-3 text-p-body font-bold text-p-navy ${focusLight}`} data-giving-draft-remove>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <section className="space-y-3" aria-label="Recent activity">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-p-title font-bold text-p-navy">Recent activity</h2>
          {rows.length > 5 && (
            <button type="button" onClick={() => navigate('/mobile/member?tab=ledger')} className={`p-press min-h-11 rounded-full px-2 text-p-body font-bold text-p-navy ${focusLight}`} data-giving-all>
              See all
            </button>
          )}
        </div>
        {rows.length ? (
          <ul className={`${card} divide-y divide-p-line overflow-hidden`}>
            {rows.slice(0, 5).map((r) => <RowItem key={r.id} row={r} money={money} onOpen={() => setOpenId(r.id)} />)}
          </ul>
        ) : (
          <EmptyState title="Nothing yet" detail="Payments you log, and payments finance records for you, show here." />
        )}
      </section>
      <p className="text-p-label font-medium text-p-quiet">Anonymous gifts are not linked to you, so they do not show here.</p>

      {open && <EntrySheet row={open} person={person} userId={a.userId} money={money} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function Tile({ icon: Icon, soft, label, value, detail, onClick, data }: { icon: typeof HandCoins; soft: string; label: string; value: string; detail: string; onClick: () => void; data: string }) {
  return (
    <button type="button" onClick={onClick} className={`p-press flex min-h-20 items-center gap-3 rounded-p-card p-4 text-left p-sm:flex-col p-sm:items-start ${soft} ${focusLight}`} data-giving-tile={data}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-p-card text-p-navy" aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-p-label font-bold text-p-navy">{label}</span>
        <span className="block break-words text-p-lead font-bold tabular-nums text-p-navy">{value}</span>
        {detail && <span className="block text-p-label font-medium text-p-text">{detail}</span>}
      </span>
    </button>
  );
}
