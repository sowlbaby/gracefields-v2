import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, CalendarRange, ChevronLeft, Repeat, Target, X, XCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, Pledge, fmtDate, fmtGhs, parseGhs } from '../../data/financeData';
import { SCHEDULE_WORDS, makePledge, pledgeSchedule, projectsFor } from '../../ledger/rules';
import { nowAt } from '../../ledger/store';
import { ScheduleKind } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { Button, ChoiceCard, EmptyState, Illustration, SuccessScreen, TextField, focusLight, gutter } from '../../components/pwa';
import { CheckCard, Note, card, field, label } from '../../components/member/memberUi';
import { Person } from './givingUi';
import { artOf } from './PledgesTab';

const FULL = 'min-h-[calc(100dvh-56px-var(--p-safe-top)-var(--p-safe-bottom))] lg:min-h-[calc(100dvh-56px)]';
type Step = 'amount' | 'how' | 'check';
const STEPS: Step[] = ['amount', 'how', 'check'];
const TITLES: Record<Step, string> = { amount: 'How much will you pledge?', how: 'How will you give it?', check: 'Check your pledge' };
const KINDS: { kind: ScheduleKind; icon: typeof Target; detail: string }[] = [
  { kind: 'once', icon: Target, detail: 'All of it on one date' },
  { kind: 'weekly', icon: Repeat, detail: 'A part each week until the project closes' },
  { kind: 'monthly', icon: CalendarDays, detail: 'A part each month until the project closes' },
  { kind: 'dates', icon: CalendarRange, detail: 'Choose the dates yourself' },
];
const chip = (on: boolean) => `p-press min-h-11 rounded-full px-4 text-p-body font-bold tabular-nums ${focusLight} ${on ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`;

/** A4: make a pledge as a T5 step form: amount > how and when > check. Nothing is paid here. */
export function MakePledge({ person, projectId, onBack }: { person: Person; projectId: string | null; onBack: () => void }) {
  const navigate = useNavigate();
  const { campaigns } = useFinance();
  const { state, ctx, run, read } = useLedger();
  const project = projectsFor(state, campaigns, ctx().memberBranch(person.id), DEMO_TODAY).find((c) => c.id === projectId);
  const d = project ? state.projects[project.id] : undefined;
  const [step, setStep] = useState<Step>('amount');
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<ScheduleKind>('monthly');
  const [start, setStart] = useState(DEMO_TODAY);
  const [dates, setDates] = useState<string[]>([]);
  const [newDate, setNewDate] = useState('');
  const [reminders, setReminders] = useState(true);
  const [error, setError] = useState('');
  const [done, setDone] = useState<Pledge | null>(null);

  if (!project)
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <EmptyState art="offering" title="This project is not taking pledges" detail="It may have closed. Your pledges and the open projects are on the Pledges page." />
        <Button onClick={() => navigate('/mobile/member?tab=pledges', { replace: true })}>My pledges</Button>
      </div>
    );

  const pesewas = parseGhs(amount) ?? 0;
  const at = STEPS.indexOf(step);
  const end = kind === 'once' ? start : kind === 'dates' ? [...dates].sort().pop() ?? start : project.end;
  const preview = pesewas ? pledgeSchedule({ id: 'x', campaignId: project.id, personId: person.id, personName: '', amount: pesewas, frequency: 'Monthly', start, end, paidBefore: 0, createdBy: '', createdAt: '' }, { schedule: kind, dates, reminders }, pesewas) : [];

  const nextStep = () => {
    setError('');
    if (step === 'amount') {
      if (!pesewas) return setError('Enter the amount you will pledge.');
      if (d?.minimum && pesewas < d.minimum) return setError(`The smallest pledge for this project is ${fmtGhs(d.minimum)}.`);
      return setStep('how');
    }
    if (step === 'how') {
      if (!start || start < DEMO_TODAY) return setError('Choose a start date from today.');
      if (start > project.end) return setError(`Choose a date before the project closes on ${fmtDate(project.end)}.`);
      if (kind === 'dates' && !dates.length) return setError('Add at least one date.');
      return setStep('check');
    }
    const r = run(makePledge(read(), { campaignId: project.id, memberId: person.id, memberName: person.fullName, amount: pesewas, schedule: kind, start, dates: kind === 'dates' ? dates : undefined, reminders }, { name: person.fullName, personId: person.id, role: 'member' }, ctx(), nowAt()));
    if (!r.ok) return setError(r.why);
    setDone(r.pledge);
  };
  const addDate = () => {
    if (!newDate) return;
    if (newDate < start || newDate > project.end) return setError(`Choose a date between ${fmtDate(start)} and ${fmtDate(project.end)}.`);
    setError('');
    setDates([...new Set([...dates, newDate])].sort());
    setNewDate('');
  };

  if (done)
    return (
      <div className={`-mx-4 -my-4 flex flex-col ${FULL}`} data-pledge-done>
        <SuccessScreen still fill={false} className="!min-h-96 !rounded-none !pb-20" title="Thank you for your pledge" detail={`${fmtGhs(done.amount)} to ${project.name}. Give when you are ready, then log the payment so finance can confirm it.`} />
        <div className={`relative -mt-7 flex flex-1 flex-col rounded-t-p-sheet bg-p-page pt-6 ${gutter}`} style={{ paddingBottom: 'calc(16px + var(--p-safe-bottom))' }}>
          <div className="mx-auto mt-auto w-full max-w-xl space-y-2">
            <Button onClick={() => navigate(`/mobile/member?tab=pledges&pledge=${done.id}`, { replace: true })} data-pledge-see>See my pledge</Button>
            <Button tone="white" onClick={() => navigate('/mobile/member?tab=pledges', { replace: true })}>Done</Button>
          </div>
        </div>
      </div>
    );

  return (
    <div className={`-mx-4 -my-4 flex flex-col ${FULL}`} data-pledge-flow data-pledge-step={step}>
      <div className={`mx-auto w-full max-w-xl flex-1 space-y-6 pb-6 pt-4 ${gutter}`}>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => (at > 0 ? setStep(STEPS[at - 1]) : onBack())} className={`p-press -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-p-body font-bold text-p-navy ${focusLight}`} data-pledge-step-back>
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            Back
          </button>
          <div className="flex flex-1 gap-1.5" role="img" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
            {STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= at ? 'bg-p-navy' : 'bg-p-line'}`} />)}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 items-end justify-center overflow-hidden rounded-p-ctl bg-p-soft-blue" aria-hidden="true">
            <Illustration name={artOf(state, project.id)} className="h-12 w-auto max-w-none" />
          </span>
          <div className="min-w-0">
            <p className="text-p-body font-bold text-p-navy">{project.name}</p>
            <p className="text-p-label font-medium text-p-quiet">Closes {fmtDate(project.end)}</p>
          </div>
        </div>
        <h2 className="text-p-title font-bold text-p-navy">{TITLES[step]}</h2>

        {step === 'amount' && (
          <>
            {!!d?.suggested?.length && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested amounts">
                {d.suggested.map((v) => (
                  <button key={v} type="button" aria-pressed={pesewas === v} onClick={() => setAmount((v / 100).toFixed(2))} className={chip(pesewas === v)} data-pledge-suggest={v}>
                    {fmtGhs(v)}
                  </button>
                ))}
              </div>
            )}
            <TextField label="Amount (GHS)" inputMode="decimal" placeholder="For example 1000" hint={d?.minimum ? `At least ${fmtGhs(d.minimum)}` : undefined} value={amount} onChange={(e) => setAmount(e.target.value)} data-pledge-amount />
          </>
        )}

        {step === 'how' && (
          <>
            <fieldset className="space-y-3">
              <legend className="sr-only">How you will give</legend>
              {KINDS.map((k) => <ChoiceCard key={k.kind} name="pledge-kind" value={k.kind} icon={k.icon} title={k.kind === 'dates' ? 'On my own dates' : SCHEDULE_WORDS[k.kind]} detail={k.detail} checked={kind === k.kind} onChange={() => setKind(k.kind)} data-pledge-kind={k.kind} />)}
            </fieldset>
            <div>
              <label htmlFor="pledge-start" className={label}>{kind === 'once' ? 'When will you give it?' : 'Start date'}</label>
              <input id="pledge-start" type="date" min={DEMO_TODAY} max={project.end} value={start} onChange={(e) => setStart(e.target.value)} className={field} data-pledge-start />
            </div>
            {kind === 'dates' && (
              <div className="space-y-3">
                <label htmlFor="pledge-date" className={label}>Your dates</label>
                <div className="flex gap-2">
                  <input id="pledge-date" type="date" min={start} max={project.end} value={newDate} onChange={(e) => setNewDate(e.target.value)} className={`${field} min-w-0 flex-1`} data-pledge-date />
                  <Button block={false} tone="white" onClick={addDate} data-pledge-add-date>Add</Button>
                </div>
                {dates.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {dates.map((x) => (
                      <li key={x}>
                        <button type="button" onClick={() => setDates(dates.filter((y) => y !== x))} aria-label={`Remove ${fmtDate(x)}`} className={`p-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-p-soft-blue px-3 text-p-body font-bold text-p-navy ${focusLight}`}>
                          {fmtDate(x)}
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <CheckCard checked={reminders} onChange={setReminders} detail="A kind message near each date, at most once a month. You can turn it off later." data-pledge-remind>
              Remind me
            </CheckCard>
          </>
        )}

        {step === 'check' && (
          <>
            <section className={`${card} overflow-hidden`} data-pledge-summary>
              <div className="bg-p-soft-blue px-5 py-5 text-center">
                <p className="text-p-label font-bold text-p-navy">You pledge</p>
                <p className="text-p-amount font-bold tabular-nums text-p-navy">{fmtGhs(pesewas)}</p>
              </div>
              <dl className="divide-y divide-p-line px-4">
                <Line k="For" v={project.name} />
                <Line k="How" v={kind === 'dates' ? 'On my own dates' : SCHEDULE_WORDS[kind]} />
                <Line k={kind === 'once' ? 'Date' : 'From'} v={fmtDate(start)} />
                {preview.length > 1 && <Line k="Each time" v={`About ${fmtGhs(preview[0].amount)} · ${preview.length} times`} />}
                <Line k="Reminders" v={reminders ? 'On' : 'Off'} />
              </dl>
            </section>
            <Note>A pledge is a promise, not a debt. You can raise it at any time. To lower or cancel it, ask the finance team.</Note>
          </>
        )}
      </div>

      <div className={`sticky bottom-0 mt-auto border-t border-p-line bg-p-card pt-3 ${gutter}`} style={{ paddingBottom: 'calc(12px + var(--p-safe-bottom))' }}>
        <div className="mx-auto max-w-xl space-y-2">
          {error && (
            <p role="alert" className="flex items-start gap-1.5 text-p-label font-bold text-p-stop">
              <XCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
          <Button onClick={nextStep} data-pledge-next={step}>{step === 'check' ? 'Make my pledge' : 'Next'}</Button>
        </div>
      </div>
    </div>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-p-body text-p-quiet">{k}</dt>
      <dd className="min-w-0 text-right text-p-body font-semibold text-p-navy [overflow-wrap:anywhere]">{v}</dd>
    </div>
  );
}
