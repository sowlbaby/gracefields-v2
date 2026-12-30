import { ReactNode, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Copy, ShieldCheck, XCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, LEDGERS, LedgerId, fmtDate, fmtGhs, parseGhs } from '../../data/financeData';
import { saveDraft } from '../../ledger/drafts';
import { LogInput, addMonth, duesMonths, logPayment, openPledges, pledgeAmount, pledgePaid } from '../../ledger/rules';
import { nowAt } from '../../ledger/store';
import { METHOD_WORDS, ONLINE, methodsFrom, PURPOSE_WORDS, PayMethod, Purpose, SubmissionItem } from '../../ledger/types';
import { useLedger } from '../../ledger/useLedger';
import { forWords, monthName, monthShort } from '../../ledger/view';
import { scopeName } from '../../settings/branches';
import { useSettingValue } from '../../settings/useProcessRules';
import { Button, ChoiceCard, SuccessScreen, TextField, focusLight, gutter } from '../../components/pwa';
import { CheckCard, card, field, label } from '../../components/member/memberUi';
import { METHOD_ICON, Person, ProofField, useProofPicker } from './givingUi';

/** Full height under the navy title bar. The bottom bar is hidden on this page, so only the safe areas count. */
const FULL = 'min-h-[calc(100dvh-56px-var(--p-safe-top)-var(--p-safe-bottom))] lg:min-h-[calc(100dvh-56px)]';
type Step = 'for' | 'how' | 'details' | 'check';
const STEPS: Step[] = ['for', 'how', 'details', 'check'];
const TITLES: Record<Step, string> = { for: 'What is it for?', how: 'How did you pay?', details: 'Payment details', check: 'Check and send' };
const PURPOSES: Purpose[] = ['tithe', 'welfare', 'pledge'];
const METHODS: PayMethod[] = ['momo', 'bank', 'card', 'link', 'cash'];
const SERVICES = ['Sunday first service', 'Sunday second service', 'Midweek service', 'Other'];
const THIS_MONTH = DEMO_TODAY.slice(0, 7);
/** Which "Ways to give" lines (Settings) are the details for each way of paying. */
const DETAIL_LINE: Record<PayMethod, RegExp> = { momo: /^momo/i, bank: /^bank/i, card: /^(card|pos)/i, link: /^(link|payment link)/i, cash: /^(at church|cash)/i };
const chip = (on: boolean, off = false) => `p-press min-h-11 rounded-full px-3 text-p-label font-bold tabular-nums ${focusLight} ${off ? 'border border-p-line bg-p-page text-p-quiet' : on ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`;
const select = `${field} font-semibold`;

/**
 * A2 as a T5 step form: what it is for (split allowed) > how it was paid, with the church's details > the
 * payment details > check and send. It is a claim: it shows as Waiting until finance confirms it.
 * Never asks for a MoMo PIN, card number or password. Without internet it waits on the phone and sends later.
 */
export function LogPayment({ person, pledgeId: startPledge, welfare: startWelfare, onBack }: { person: Person; pledgeId?: string | null; welfare?: string | null; onBack: () => void }) {
  const navigate = useNavigate();
  const { pledges, campaigns } = useFinance();
  const { state, ctx, run, read } = useLedger();
  const home: LedgerId = LEDGERS.some((l) => l.id === person.branchId) ? (person.branchId as LedgerId) : 'ahodwo';
  const ways = useSettingValue<string[]>('portal.waysToGive', scopeName(home)) ?? [];
  // One key for this form: sending twice, or once offline and again online, is one payment.
  const [clientKey] = useState(() => `${person.id}-${Date.now().toString(36)}`);

  const [step, setStep] = useState<Step>('for');
  // Opened from Welfare dues with months chosen: those months, and what is still to pay for them.
  const [presetMonths] = useState(() => (startWelfare ? startWelfare.split(',').filter((m) => /^\d{4}-\d{2}$/.test(m)) : []));
  const [total, setTotal] = useState(() => {
    const p0 = state.duesPlans[0];
    if (!presetMonths.length || !p0) return '';
    const grid = [...new Set(presetMonths.map((m) => m.slice(0, 4)))].flatMap((y) => duesMonths(state, person.id, p0, y));
    const due = grid.filter((g) => presetMonths.includes(g.month)).reduce((a, g) => a + Math.max(0, g.rate - g.paid), 0);
    return due ? (due / 100).toFixed(2) : '';
  });
  // Opened from a pledge ("Pay towards it"): the pledge is already chosen.
  const [chosen, setChosen] = useState<Purpose[]>(startPledge ? ['pledge'] : presetMonths.length ? ['welfare'] : []);
  const [parts, setParts] = useState<Record<Purpose, string>>({ tithe: '', welfare: '', pledge: '' });
  const [titheMonth, setTitheMonth] = useState(THIS_MONTH);
  const [welfareMonths, setWelfareMonths] = useState<string[]>(presetMonths);
  const [pledgeId, setPledgeId] = useState(startPledge ?? '');
  const allowed = methodsFrom(useSettingValue<string[]>('finance.givingMethods') ?? []);
  const proofFor = methodsFrom(useSettingValue<string[]>('finance.givingProof') ?? []).filter((m) => ONLINE.includes(m));
  const methods = METHODS.filter((m) => allowed.includes(m));
  const [method, setMethod] = useState<PayMethod>(methods[0] ?? 'momo');
  const [datePaid, setDatePaid] = useState(DEMO_TODAY);
  const [branchId, setBranchId] = useState<LedgerId>(home);
  const [reference, setReference] = useState('');
  const [sender, setSender] = useState('');
  const [service, setService] = useState(SERVICES[0]);
  const [receivedBy, setReceivedBy] = useState('');
  const [envelope, setEnvelope] = useState('');
  const picker = useProofPicker();
  const [error, setError] = useState('');
  const [warn, setWarn] = useState('');
  const [done, setDone] = useState<'' | 'sent' | 'saved'>('');
  const [copied, setCopied] = useState('');

  const mine = useMemo(() => openPledges(state, person.id, { pledges }), [state, person.id, pledges]);
  const plan = state.duesPlans[0];
  const dues = useMemo(() => (plan ? [...duesMonths(state, person.id, plan, THIS_MONTH.slice(0, 4)), ...duesMonths(state, person.id, plan, addMonth(THIS_MONTH, 12).slice(0, 4))] : []), [state, person.id, plan]);
  // Past months not yet paid, and the next six months.
  const welfareChoices = dues.filter((d) => d.state !== 'Not required' && d.month <= addMonth(THIS_MONTH, 6) && (d.month >= THIS_MONTH || d.state !== 'Paid'));
  const totalP = parseGhs(total) ?? 0;
  const amountOf = (p: Purpose) => (chosen.length === 1 ? totalP : parseGhs(parts[p]) ?? 0);
  const items: SubmissionItem[] = chosen.map((p) => ({ purpose: p, amount: amountOf(p), ...(p === 'tithe' ? { month: titheMonth } : p === 'welfare' ? { months: [...welfareMonths].sort() } : { pledgeId }) }));
  const split = items.reduce((a, i) => a + i.amount, 0);
  const online = ONLINE.includes(method);
  const details = ways.filter((w) => DETAIL_LINE[method].test(w.trim()));

  const input = (sure = false): LogInput => ({
    clientKey,
    memberId: person.id,
    memberName: person.fullName,
    branchId,
    method,
    datePaid,
    items,
    total: totalP,
    reference: online ? reference : undefined,
    senderName: online ? sender : undefined,
    service: online ? undefined : service,
    receivedBy: online ? undefined : receivedBy,
    envelope: online ? undefined : envelope,
    proof: online ? picker.proof : undefined,
    sure,
  });

  const check = (s: Step): string => {
    if (s === 'for') {
      if (!(totalP > 0)) return 'Enter the amount you paid.';
      if (!chosen.length) return 'Choose what it is for.';
      if (chosen.includes('welfare') && !welfareMonths.length) return 'Choose the month or months for welfare dues.';
      if (chosen.includes('pledge') && !pledgeId) return 'Choose the pledge.';
      if (items.some((i) => !(i.amount > 0))) return 'Enter an amount for each part.';
      if (split !== totalP) return `The parts add up to ${fmtGhs(split)}, not ${fmtGhs(totalP)}.`;
    }
    if (s === 'details') {
      if (!datePaid || datePaid > DEMO_TODAY) return 'The date paid cannot be in the future.';
      if (online && !reference.trim()) return 'Enter the transaction reference.';
      if (picker.problem) return picker.problem;
      if (proofFor.includes(method) && !picker.proof) return 'Add a screenshot or receipt of the payment.';
    }
    return '';
  };
  const at = STEPS.indexOf(step);
  const next = () => {
    const why = check(step);
    setError(why);
    if (why) return;
    if (step !== 'check') return setStep(STEPS[at + 1]);
    send(false);
  };
  const send = (sure: boolean) => {
    setWarn('');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const { proof: _drop, ...rest } = input(sure);
      void _drop;
      saveDraft({ input: rest, memberName: person.fullName, savedAt: nowAt() });
      return setDone('saved');
    }
    const r = run(logPayment(read(), input(sure), { name: person.fullName, personId: person.id, role: 'member' }, ctx(), nowAt(), { methods: allowed, proofFor }));
    if (!r.ok) {
      if (r.code === 'maybe-duplicate') return setWarn(r.why);
      return setError(r.why);
    }
    setError('');
    setDone('sent');
  };
  const back = () => {
    setError('');
    setWarn('');
    if (at === 0) return onBack();
    setStep(STEPS[at - 1]);
  };
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      setCopied('');
    }
  };
  const togglePurpose = (p: Purpose, on: boolean) => {
    setChosen((c) => (on ? PURPOSES.filter((x) => x === p || c.includes(x)) : c.filter((x) => x !== p)));
    if (on && p === 'pledge' && mine.length === 1) setPledgeId(mine[0].id);
  };

  if (done)
    return (
      <div className={`-mx-4 -my-4 flex flex-col ${FULL}`} data-log-done={done}>
        <SuccessScreen still fill={false} className="!min-h-96 !rounded-none !pb-20" title={done === 'sent' ? 'Sent. Finance will confirm it.' : 'Saved on this phone'} detail={done === 'sent' ? 'It shows as Waiting in your ledger until then. It counts once finance confirms it.' : 'There is no internet. It will send by itself when you are back online.'} />
        <div className={`relative -mt-7 flex flex-1 flex-col rounded-t-p-sheet bg-p-page pt-6 ${gutter}`} style={{ paddingBottom: 'calc(16px + var(--p-safe-bottom))' }}>
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3">
            <dl className={`${card} divide-y divide-p-line px-4`}>
              <Row k="Amount" v={fmtGhs(totalP)} />
              <Row k="Paid by" v={METHOD_WORDS[method]} />
              <Row k="Date paid" v={fmtDate(datePaid)} />
            </dl>
            <div className="mt-auto space-y-2 pt-4">
              <Button onClick={() => navigate('/mobile/member?tab=ledger', { replace: true })} data-log-ledger>See my ledger</Button>
              <Button tone="white" onClick={onBack} data-log-close>Done</Button>
            </div>
          </div>
        </div>
      </div>
    );

  return (
    <div className={`-mx-4 -my-4 flex flex-col ${FULL}`} data-log-flow data-log-step={step}>
      <div className={`mx-auto w-full max-w-xl flex-1 space-y-6 pb-6 pt-4 ${gutter}`}>
        <div className="flex items-center gap-3">
          {at > 0 && (
            <button type="button" onClick={back} className={`p-press -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-p-body font-bold text-p-navy ${focusLight}`} data-log-back>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              Back
            </button>
          )}
          <div className="flex flex-1 gap-1.5" role="img" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= at ? 'bg-p-navy' : 'bg-p-line'}`} />
            ))}
          </div>
        </div>

        <h2 className="text-p-title font-bold text-p-navy">{TITLES[step]}</h2>

        {step === 'for' && (
          <>
            <TextField label="Amount you paid (GHS)" inputMode="decimal" placeholder="For example 500" value={total} onChange={(e) => setTotal(e.target.value)} data-log-total />
            <fieldset className="space-y-3">
              <legend className="mb-2 text-p-body font-bold text-p-navy">Choose one or more</legend>
              {PURPOSES.map((p) => (
                <div key={p} className="space-y-3">
                  <CheckCard checked={chosen.includes(p)} onChange={(on) => togglePurpose(p, on)} detail={p === 'pledge' && !mine.length ? 'You have no open pledge' : undefined} data-log-purpose={p}>
                    {PURPOSE_WORDS[p]}
                  </CheckCard>
                  {chosen.includes(p) && (
                    <div className="space-y-3 rounded-p-card bg-p-card p-4 ring-1 ring-inset ring-p-line" data-log-part={p}>
                      {chosen.length > 1 && <TextField label={`${PURPOSE_WORDS[p]} amount (GHS)`} inputMode="decimal" value={parts[p]} onChange={(e) => setParts({ ...parts, [p]: e.target.value })} data-log-part-amount={p} />}
                      {p === 'tithe' && (
                        <div>
                          <label htmlFor="log-tithe-month" className={label}>For which month?</label>
                          <select id="log-tithe-month" value={titheMonth} onChange={(e) => setTitheMonth(e.target.value)} className={select} data-log-tithe-month>
                            {Array.from({ length: 14 }, (_, i) => addMonth(THIS_MONTH, 1 - i)).map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
                          </select>
                        </div>
                      )}
                      {p === 'welfare' && (
                        <div>
                          <p className={label}>For which months?</p>
                          <div className="flex flex-wrap gap-2" role="group" aria-label="Welfare months">
                            {welfareChoices.map((d) => {
                              const on = welfareMonths.includes(d.month);
                              return (
                                <button key={d.month} type="button" aria-pressed={on} disabled={d.state === 'Paid'} onClick={() => setWelfareMonths(on ? welfareMonths.filter((x) => x !== d.month) : [...welfareMonths, d.month])} className={chip(on, d.state === 'Paid')} data-log-welfare-month={d.month}>
                                  {monthShort(d.month)}{d.state === 'Paid' ? ' · paid' : d.state === 'Waiting' ? ' · waiting' : ''}
                                </button>
                              );
                            })}
                          </div>
                          {plan && welfareMonths.length > 0 && <p className="mt-2 text-p-label font-medium text-p-quiet">Dues for these months: {fmtGhs(dues.filter((d) => welfareMonths.includes(d.month)).reduce((a2, d) => a2 + d.rate - d.paid, 0))}</p>}
                        </div>
                      )}
                      {p === 'pledge' && (
                        <div className="space-y-2" role="radiogroup" aria-label="Your pledges">
                          {mine.map((pl) => {
                            const left = pledgeAmount(state, pl) - pledgePaid(state, pl);
                            return (
                              <label key={pl.id} className={`p-press flex min-h-14 cursor-pointer items-center gap-3 rounded-p-ctl border-2 px-4 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-p-navy ${pledgeId === pl.id ? 'border-p-navy bg-p-soft-blue' : 'border-p-line bg-p-card'}`} data-log-pledge={pl.id}>
                                <input type="radio" name="log-pledge" checked={pledgeId === pl.id} onChange={() => setPledgeId(pl.id)} className="sr-only" />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-p-body font-semibold text-p-navy">{forWords({ purpose: 'pledge', pledgeId: pl.id }, pledges, campaigns)}</span>
                                  <span className="block text-p-label font-medium text-p-quiet">Left to give {fmtGhs(left)}</span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </fieldset>
            {chosen.length > 1 && totalP > 0 && (
              <p className={`rounded-p-ctl px-4 py-3 text-p-body font-semibold ${split === totalP ? 'bg-p-ok-soft text-p-ok' : 'bg-p-soft-blue text-p-navy'}`} aria-live="polite" data-log-split>
                {split === totalP ? `The parts add up to ${fmtGhs(totalP)}.` : split < totalP ? `${fmtGhs(totalP - split)} still to share out.` : `The parts are ${fmtGhs(split - totalP)} more than the amount.`}
              </p>
            )}
          </>
        )}

        {step === 'how' && (
          <>
            <div className="space-y-3" role="radiogroup" aria-label="How you paid">
              {methods.map((m) => (
                <ChoiceCard key={m} name="log-method" value={m} icon={METHOD_ICON[m]} title={METHOD_WORDS[m]} checked={method === m} onChange={() => setMethod(m)} data-log-method={m} />
              ))}
            </div>
            <section className={`${card} p-4`} data-log-details>
              <h3 className="text-p-body font-bold text-p-navy">The church's {method === 'cash' ? 'collection' : 'payment details'}</h3>
              {details.length ? (
                <ul className="mt-2 space-y-2">
                  {details.map((d) => {
                    const text = d.split(':').slice(1).join(':').trim() || d;
                    return (
                      <li key={d} className="flex items-center gap-3">
                        <span className="min-w-0 flex-1 text-p-body text-p-text [overflow-wrap:anywhere]">{text}</span>
                        {/\d{4}/.test(text) && (
                          <button type="button" onClick={() => void copy(text)} aria-label="Copy the details" className={`p-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-p-line text-p-navy ${focusLight}`} data-log-copy>
                            <Copy className="h-5 w-5" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-1 text-p-body text-p-quiet">Ask the finance office for the details.</p>
              )}
              {copied && <p className="mt-2 text-p-label font-bold text-p-ok" role="status">Copied.</p>}
              <p className="mt-2 text-p-label font-medium text-p-quiet">For {scopeName(home)}. Set by the church, never by a message or call.</p>
            </section>
          </>
        )}

        {step === 'details' && (
          <>
            <TextField label="Date paid" type="date" max={DEMO_TODAY} value={datePaid} onChange={(e) => setDatePaid(e.target.value)} data-log-date />
            <div>
              <label htmlFor="log-branch" className={label}>Paid to which branch?</label>
              <select id="log-branch" value={branchId} onChange={(e) => setBranchId(e.target.value as LedgerId)} className={select} data-log-branch>
                {LEDGERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            {online ? (
              <>
                <TextField label="Transaction reference" value={reference} onChange={(e) => setReference(e.target.value)} hint="From your SMS or receipt, for example MP261221.1432.A10077." autoComplete="off" data-log-reference />
                <TextField label="Sender name or number (optional)" value={sender} onChange={(e) => setSender(e.target.value)} hint="Only if someone else sent it for you." data-log-sender />
                <ProofField picker={picker} id="log-proof" needed={proofFor.includes(method)} />
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="log-service" className={label}>Which service?</label>
                  <select id="log-service" value={service} onChange={(e) => setService(e.target.value)} className={select} data-log-service>
                    {SERVICES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <TextField label="Who received it (optional)" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} data-log-received />
                <TextField label="Envelope or receipt number (optional)" value={envelope} onChange={(e) => setEnvelope(e.target.value)} data-log-envelope />
              </>
            )}
          </>
        )}

        {step === 'check' && (
          <>
            <section className={`${card} overflow-hidden`} data-log-summary>
              <div className="bg-p-soft-blue px-5 py-5 text-center">
                <p className="text-p-label font-bold text-p-navy">You paid</p>
                <p className="mt-1 text-p-amount font-bold tabular-nums text-p-navy">{fmtGhs(totalP)}</p>
              </div>
              <dl className="divide-y divide-p-line px-5">
                {items.map((i) => <Row key={i.purpose} k={PURPOSE_WORDS[i.purpose]} v={`${fmtGhs(i.amount)} · ${forWords(i, pledges, campaigns)}`} />)}
                <Row k="Paid by" v={METHOD_WORDS[method]} />
                <Row k="Date paid" v={fmtDate(datePaid)} />
                <Row k="Paid to" v={LEDGERS.find((l) => l.id === branchId)!.name} />
                {online ? <Row k="Reference" v={reference.trim()} /> : <Row k="Service" v={service} />}
                {picker.proof && <Row k="Screenshot" v={picker.proof.name} />}
              </dl>
            </section>
            <p className="flex items-start gap-2 text-p-label font-medium text-p-quiet">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-p-navy" aria-hidden="true" />
              The church never asks for your MoMo PIN, card number or password.
            </p>
            {warn && (
              <div className="space-y-3 rounded-p-card bg-p-wait-soft p-4" role="alert" data-log-warn>
                <p className="text-p-body font-semibold text-p-wait">{warn}</p>
                <Button tone="white" onClick={() => send(true)} data-log-sure>It is a different payment, send it</Button>
              </div>
            )}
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
          <Button onClick={next} data-log-next={step}>{step === 'check' ? 'Send' : 'Next'}</Button>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-p-body text-p-quiet">{k}</dt>
      <dd className="min-w-0 text-right text-p-body font-semibold text-p-navy [overflow-wrap:anywhere]">{v}</dd>
    </div>
  );
}

