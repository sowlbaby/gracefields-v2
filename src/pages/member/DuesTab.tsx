import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Clock, HeartHandshake, Minus, CircleDashed, CircleDot } from 'lucide-react';
import { DEMO_TODAY, fmtGhs } from '../../data/financeData';
import { addMonth, duesMonths, exemptIn, paidUpTo, rateFor } from '../../ledger/rules';
import { useLedgerState } from '../../ledger/store';
import { MonthState } from '../../ledger/types';
import { monthName, monthShort } from '../../ledger/view';
import { useSettingValue } from '../../settings/useProcessRules';
import { Button, EmptyState, focusLight } from '../../components/pwa';
import { Note, card } from '../../components/member/memberUi';
import { HIDDEN, Person, useShowAmounts } from './givingUi';

const THIS_MONTH = DEMO_TODAY.slice(0, 7);
/** Months a member can pay for here: anything due so far this year and next, and up to six months ahead (as in Log a payment). */
const LAST_PAYABLE = addMonth(THIS_MONTH, 6);
const STATE_LOOK: Record<MonthState, { cls: string; icon: typeof Check }> = {
  Paid: { cls: 'bg-p-ok-soft text-p-ok', icon: Check },
  'Part paid': { cls: 'bg-p-wait-soft text-p-wait', icon: CircleDot },
  Waiting: { cls: 'bg-p-soft-blue text-p-navy', icon: Clock },
  'Not paid': { cls: 'bg-p-card text-p-text ring-1 ring-inset ring-p-line', icon: CircleDashed },
  'Not required': { cls: 'bg-p-page text-p-quiet', icon: Minus },
};

/**
 * A5: the member's welfare dues, month by month, and paying for past or future months.
 * This screen is only about dues. It never shows welfare support requests or cases.
 */
export function DuesTab({ person }: { person: Person }) {
  const navigate = useNavigate();
  const state = useLedgerState();
  const canLog = useSettingValue<boolean>('portal.onlineGiving');
  const [show] = useShowAmounts();
  const plan = state.duesPlans[0];
  const years = plan ? [...new Set([plan.start.slice(0, 4), THIS_MONTH.slice(0, 4), addMonth(THIS_MONTH, 12).slice(0, 4)])].sort() : [];
  const [year, setYear] = useState(THIS_MONTH.slice(0, 4));
  const [picked, setPicked] = useState<string[]>([]);
  if (!plan) return <EmptyState art="family" title="No welfare dues" detail="Your church has not set up welfare dues in the app." />;

  const grid = duesMonths(state, person.id, plan, year);
  const rate = rateFor(plan, THIS_MONTH);
  const nextRate = plan.rates.filter((r) => r.from > THIS_MONTH).sort((a, b) => a.from.localeCompare(b.from))[0];
  const upTo = paidUpTo(state, person.id, plan, DEMO_TODAY);
  const exempt = exemptIn(state, person.id, plan.id, THIS_MONTH);
  const payable = (m: (typeof grid)[number]) => (m.state === 'Not paid' || m.state === 'Part paid') && m.month <= LAST_PAYABLE && m.month >= plan.start;
  const owed = (m: string) => {
    const g = duesMonths(state, person.id, plan, m.slice(0, 4)).find((x) => x.month === m);
    return g ? Math.max(0, g.rate - g.paid) : 0;
  };
  const total = picked.reduce((a, m) => a + owed(m), 0);
  const toggle = (m: string) => setPicked((all) => (all.includes(m) ? all.filter((x) => x !== m) : [...all, m].sort()));

  return (
    <div className="mx-auto max-w-xl space-y-5" data-member-dues>
      <section className={`${card} space-y-3 p-5`} data-dues-plan>
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-amber text-p-navy" aria-hidden="true"><HeartHandshake className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 className="text-p-title font-bold text-p-navy">{plan.name}</h2>
            <p className="text-p-body font-semibold text-p-text">{exempt ? 'Not required for you at the moment' : `${fmtGhs(rate)} a month`}</p>
          </div>
        </div>
        {plan.covers && <p className="text-p-body text-p-text">{plan.covers}.</p>}
        {nextRate && !exempt && <p className="text-p-label font-medium text-p-quiet">From {monthName(nextRate.from)}: {fmtGhs(nextRate.amount)} a month. Earlier months stay as they were.</p>}
        <p className="text-p-body font-bold text-p-navy" data-dues-upto>{upTo ? `Paid up to ${monthName(upTo)}` : 'Nothing paid yet'}</p>
      </section>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-p-title font-bold text-p-navy">Months</h2>
        <select value={year} onChange={(e) => { setYear(e.target.value); }} aria-label="Year" className={`h-11 rounded-full border border-p-line bg-p-card px-3 text-p-body font-bold text-p-navy ${focusLight}`} data-dues-year>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <ul className="grid grid-cols-3 gap-2" data-dues-grid>
        {grid.map((m) => {
          const look = STATE_LOOK[m.state];
          const can = canLog && payable(m);
          const on = picked.includes(m.month);
          const body = (
            <>
              <span className="block text-p-body font-bold">{monthShort(m.month).split(' ')[0]}</span>
              <span className="mt-1 flex items-center gap-1 text-p-label font-semibold">
                <look.icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {m.month < plan.start ? 'No dues yet' : m.state}
              </span>
              {m.state === 'Part paid' && <span className="block text-p-label font-medium tabular-nums">{show ? `${fmtGhs(m.rate - m.paid)} left` : HIDDEN}</span>}
            </>
          );
          return (
            <li key={m.month}>
              {can ? (
                <button type="button" aria-pressed={on} aria-label={`${monthName(m.month)}: ${m.state}. ${on ? 'Chosen' : 'Choose to pay'}`} onClick={() => toggle(m.month)} className={`p-press block min-h-20 w-full rounded-p-card p-3 text-left ${on ? 'bg-p-navy text-p-on-navy' : look.cls} ${focusLight}`} data-dues-month={m.month} data-state={m.state}>
                  {body}
                </button>
              ) : (
                <div className={`min-h-20 rounded-p-card p-3 ${look.cls}`} data-dues-month={m.month} data-state={m.state}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {canLog && !exempt && <p className="text-p-label font-medium text-p-quiet">Tap the months you want to pay for. You can pay for past months and up to six months ahead.</p>}
      <Note>Paid in person or by MoMo? Log the payment and finance will confirm it. A month shows as Paid once it is confirmed.</Note>

      {picked.length > 0 && (
        <div className="sticky bottom-0 -mx-4 border-t border-p-line bg-p-card px-4 py-3" data-dues-paybar>
          <div className="mx-auto max-w-xl">
            <Button onClick={() => navigate(`/mobile/member?tab=log&welfare=${picked.join(',')}`)} data-dues-pay>
              Pay for {picked.length} {picked.length === 1 ? 'month' : 'months'} · {fmtGhs(total)}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
