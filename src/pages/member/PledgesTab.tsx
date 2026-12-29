import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Eye, EyeOff, Plus, Target } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Campaign, DEMO_TODAY, Pledge, fmtDate, fmtGhs, parseGhs } from '../../data/financeData';
import { SCHEDULE_WORDS, changePledge, pledgeStanding, projectStatus, projectTotals, projectsFor, resolveId, scheduleOf, setReminders } from '../../ledger/rules';
import { nowAt } from '../../ledger/store';
import { GivingState } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { memberRows } from '../../ledger/view';
import { ArtName, BottomSheet, Button, EmptyState, Illustration, StatusPill, TextField, focusLight } from '../../components/pwa';
import { ART_NAMES } from '../../components/pwa/Illustration';
import { CheckCard, ErrorText, Note, card } from '../../components/member/memberUi';
import { HIDDEN, Person, RowItem, useShowAmounts } from './givingUi';

export const artOf = (s: GivingState, campaignId: string): ArtName => {
  const a = s.projects[campaignId]?.art as ArtName | undefined;
  return a && ART_NAMES.includes(a) ? a : 'offering';
};

/** A thin progress bar. Members only ever see their own pledge, or a project's share of its target. */
export function Progress({ value, of, label }: { value: number; of: number; label: string }) {
  const pct = of > 0 ? Math.min(100, Math.round((value / of) * 100)) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-p-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full rounded-full bg-p-lemon" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * A4: the member's pledges and the projects they can pledge to. A pledge is a promise, not a debt:
 * the words are "Left to give", never "owed". Members never see anyone else's pledge.
 */
export function PledgesTab({ person }: { person: Person }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { pledges, campaigns } = useFinance();
  const { state, ctx } = useLedger();
  const [show, setShow] = useShowAmounts();
  const money = (v: number) => (show ? fmtGhs(v) : HIDDEN);
  const mine = useMemo(() => pledges.filter((p) => resolveId(state, p.personId) === resolveId(state, person.id)), [pledges, state, person.id]);
  const open = mine.find((p) => p.id === params.get('pledge'));
  const projects = projectsFor(state, campaigns, ctx().memberBranch(person.id), DEMO_TODAY).filter((c) => !mine.some((p) => p.campaignId === c.id && pledgeStanding(state, p, DEMO_TODAY).amount > 0));
  const nameOf = (p: Pledge) => campaigns.find((c) => c.id === p.campaignId)?.name ?? 'Pledge';
  // Open pledges first, then completed, then cancelled.
  const order = { 'On track': 0, Behind: 0, Completed: 1, Cancelled: 2 } as const;
  const list = mine.map((p) => ({ p, s: pledgeStanding(state, p, DEMO_TODAY) })).sort((a, b) => order[a.s.status] - order[b.s.status]);

  if (open) return <PledgeDetail person={person} pledge={open} name={nameOf(open)} money={money} />;

  return (
    <div className="mx-auto max-w-xl space-y-6" data-member-pledges>
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-p-title font-bold text-p-navy">My pledges</h2>
          <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'Hide amounts' : 'Show amounts'} className={`p-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-p-line bg-p-card text-p-navy ${focusLight}`} data-pledges-show>
            {show ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
        {list.length ? (
          <ul className="space-y-3">
            {list.map(({ p, s }) => (
              <li key={p.id}>
                <button type="button" onClick={() => navigate(`/mobile/member?tab=pledges&pledge=${p.id}`)} className={`p-press ${card} block w-full p-4 text-left ${focusLight}`} data-pledge-card={p.id}>
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-p-lead font-bold text-p-navy">{nameOf(p)}</span>
                    <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
                  </span>
                  {s.status === 'Cancelled' ? (
                    <span className="mt-2 block text-p-body text-p-quiet">Cancelled</span>
                  ) : (
                    <>
                      <span className="mt-1 block text-p-body font-semibold tabular-nums text-p-text">{money(s.paid)} of {money(s.amount)}</span>
                      <span className="mt-3 block"><Progress value={s.paid} of={s.amount} label={`${nameOf(p)}: paid so far`} /></span>
                      <span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-p-label font-medium text-p-text">
                        <span>{s.status === 'Completed' ? 'Completed. Thank you.' : `Left to give ${money(s.left)}`}</span>
                        {s.next && s.status !== 'Completed' && <span>Next {fmtDate(s.next.date)}</span>}
                      </span>
                      {s.pending && <span className="mt-2 block"><StatusPill tone="wait">Change waiting for finance</StatusPill></span>}
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState art="offering" title="No pledges yet" detail="When you pledge to a church project, it shows here with what you have given." />
        )}
      </section>

      {projects.length > 0 && (
        <section className="space-y-3" aria-label="Projects you can pledge to">
          <h2 className="text-p-title font-bold text-p-navy">Projects</h2>
          <ul className="space-y-3">
            {projects.map((c) => <ProjectCard key={c.id} campaign={c} state={state} onPledge={() => navigate(`/mobile/member?tab=pledge&project=${c.id}`)} />)}
          </ul>
        </section>
      )}
      <p className="text-p-label font-medium text-p-quiet">A pledge is a promise, not a debt. Only you and the finance team see your pledge.</p>
    </div>
  );
}

function ProjectCard({ campaign, state, onPledge }: { campaign: Campaign; state: GivingState; onPledge: () => void }) {
  const { pledges } = useFinance();
  const d = state.projects[campaign.id];
  const t = projectTotals(state, campaign, { pledges });
  return (
    <li className={`${card} overflow-hidden`} data-project-card={campaign.id}>
      <div className="flex justify-center bg-p-soft-blue px-4 pt-4">
        <Illustration name={artOf(state, campaign.id)} className="h-28 w-auto max-w-full" />
      </div>
      <div className="space-y-3 p-4">
        <div>
          <h3 className="text-p-lead font-bold text-p-navy">{campaign.name}</h3>
          {campaign.purpose && <p className="mt-0.5 text-p-body text-p-text">{campaign.purpose}</p>}
          <p className="mt-1 flex items-center gap-1.5 text-p-label font-medium text-p-quiet">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Closes {fmtDate(campaign.end)}
          </p>
        </div>
        {d?.showProgress && (
          <div className="space-y-1.5">
            <Progress value={t.received} of={t.target} label={`${campaign.name}: share of the target received`} />
            <p className="text-p-label font-medium text-p-text">{Math.min(100, Math.round((t.received / t.target) * 100))}% of the target received</p>
          </div>
        )}
        <Button icon={Plus} onClick={onPledge} data-project-pledge={campaign.id}>Make a pledge</Button>
      </div>
    </li>
  );
}

function PledgeDetail({ person, pledge, name, money }: { person: Person; pledge: Pledge; name: string; money: (v: number) => string }) {
  const navigate = useNavigate();
  const { state, run, read } = useLedger();
  const [changing, setChanging] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const s = pledgeStanding(state, pledge, DEMO_TODAY);
  const terms = state.pledgeTerms[pledge.id];
  const actor = { name: person.fullName, personId: person.id, role: 'member' as const };
  const cancelled = projectStatus(state, pledge.campaignId) === 'Cancelled';
  const history = memberRows(state, person.id).filter((r) => r.line?.pledgeId === pledge.id || r.submission?.items.some((i) => i.pledgeId === pledge.id));
  const to = parseGhs(amount);
  const lower = to !== null && to < s.amount;

  const change = (value: number) => {
    const r = run(changePledge(read(), pledge, value, actor, nowAt(), reason));
    if (!r.ok) return setError(r.why);
    setChanging(false);
    setSent(r.change.kind === 'increase' ? `Your pledge is now ${money(value)}.` : r.change.kind === 'cancel' ? 'Your request to cancel was sent to finance.' : 'Your request to lower it was sent to finance.');
  };

  return (
    <div className="mx-auto max-w-xl space-y-5" data-pledge-detail={pledge.id}>
      <button type="button" onClick={() => navigate('/mobile/member?tab=pledges')} className={`p-press -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-p-body font-bold text-p-navy ${focusLight}`} data-pledge-back>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        My pledges
      </button>

      <section className={`${card} space-y-4 p-5`}>
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-lemon text-p-navy" aria-hidden="true"><Target className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 className="text-p-title font-bold text-p-navy">{name}</h2>
            <p className="text-p-label font-medium text-p-text">{SCHEDULE_WORDS[scheduleOf(pledge, terms)]}{s.status === 'Cancelled' ? ' · Cancelled' : ''}</p>
          </div>
        </div>
        {s.status !== 'Cancelled' && <Progress value={s.paid} of={s.amount} label="Paid so far" />}
        <dl className="divide-y divide-p-line">
          <Line k="Pledged" v={money(s.amount)} />
          <Line k="Given so far" v={money(s.paid)} />
          <Line k="Left to give" v={s.status === 'Completed' ? 'Nothing. Thank you.' : money(s.left)} />
          {s.next && s.status !== 'Completed' && s.status !== 'Cancelled' && <Line k="Next date" v={`${fmtDate(s.next.date)} · ${money(s.next.amount)}`} />}
        </dl>
        {s.pending && <StatusPill tone="wait">{s.pending.kind === 'cancel' ? 'Cancelling' : `Lowering to ${money(s.pending.to)}`}: waiting for finance</StatusPill>}
        {sent && <Note>{sent}</Note>}
        {cancelled && <Note>This project was cancelled, so it takes no more payments. The finance team will tell you what happens to what you gave.</Note>}
      </section>

      {s.status !== 'Cancelled' && !cancelled && (
        <div className="space-y-2">
          {s.left > 0 && <Button onClick={() => navigate(`/mobile/member?tab=log&pledge=${pledge.id}`)} data-pledge-pay>Pay towards it</Button>}
          <Button tone="white" disabled={!!s.pending} onClick={() => { setAmount(''); setReason(''); setError(''); setChanging(true); }} data-pledge-change>Change my pledge</Button>
        </div>
      )}

      {s.status !== 'Cancelled' && (
        <CheckCard checked={terms?.reminders ?? false} onChange={(on) => run(setReminders(read(), pledge, on, actor, nowAt()))} detail="A kind message near each date, at most once a month." data-pledge-reminders>
          <span className="inline-flex items-center gap-2"><Bell className="h-4 w-4" aria-hidden="true" />Remind me</span>
        </CheckCard>
      )}

      <section className="space-y-3" aria-label="Payments to this pledge">
        <h2 className="text-p-title font-bold text-p-navy">Payments</h2>
        {history.length || pledge.paidBefore ? (
          <ul className={`${card} divide-y divide-p-line overflow-hidden`}>
            {history.map((r) => <RowItem key={r.id} row={r} money={money} onOpen={() => navigate(`/mobile/member?tab=ledger&open=${r.id}`)} />)}
            {pledge.paidBefore > 0 && (
              <li className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 text-p-body">
                <span className="text-p-text">Before the app, from your pledge card</span>
                <span className="font-bold tabular-nums text-p-navy">{money(pledge.paidBefore)}</span>
              </li>
            )}
          </ul>
        ) : (
          <p className="text-p-body text-p-quiet">Nothing given yet.</p>
        )}
      </section>

      <BottomSheet open={changing} title="Change my pledge" onClose={() => setChanging(false)}>
        <div className="space-y-4" data-pledge-sheet>
          <p className="text-p-body text-p-text">You pledged {fmtGhs(s.amount)}. Raising it happens at once. To lower or cancel it, the finance team will look at your request.</p>
          <TextField label="New amount (GHS)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-pledge-new />
          {lower && <TextField label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} data-pledge-reason />}
          {error && <ErrorText>{error}</ErrorText>}
          <Button disabled={to === null} onClick={() => to !== null && change(to)} data-pledge-save>{lower ? 'Send request' : 'Raise my pledge'}</Button>
          <Button tone="white" onClick={() => change(0)} data-pledge-cancel>Ask to cancel it</Button>
        </div>
      </BottomSheet>
    </div>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-p-body text-p-quiet">{k}</dt>
      <dd className="min-w-0 text-right text-p-body font-semibold tabular-nums text-p-navy [overflow-wrap:anywhere]">{v}</dd>
    </div>
  );
}
