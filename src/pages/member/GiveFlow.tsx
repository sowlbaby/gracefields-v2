import { ReactNode, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Clock, CreditCard, ShieldCheck, Smartphone, XCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { IncomeCategory, LEDGERS, LedgerId, ONLINE_CATEGORIES, fmtGhs, parseGhs } from '../../data/financeData';
import { checkAgain, feeFor, OnlinePayment, optionsFor, PayOption, PROVIDERS, startPayment } from '../../giving/giving';
import { readGiving, simulateProvider, useGiving, writeGiving } from '../../giving/store';
import { Button, ChoiceCard, SuccessScreen, TextField, focusLight, gutter } from '../../components/pwa';
import { card } from '../../components/member/memberUi';

const CHIPS = [50, 100, 200, 500];
const SHORT: Partial<Record<IncomeCategory, string>> = { 'General offerings': 'Offering', 'Missions/outreaches/crusades': 'Missions', 'Welfare income': 'Welfare' };
/** How a gift reads in a sentence: "GHS 100.00 tithe". */
const WORDS: Partial<Record<IncomeCategory, string>> = { Tithes: 'tithe', 'General offerings': 'offering', Thanksgiving: 'thanksgiving offering', 'Missions/outreaches/crusades': 'missions gift', Pledges: 'pledge payment', 'Welfare income': 'welfare gift' };
const words = (c: IncomeCategory) => WORDS[c] ?? c.toLowerCase();
const chip = (on: boolean) => `p-press min-h-12 rounded-full px-4 text-p-body font-bold ${focusLight} ${on ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`;
const optionName = (o: PayOption) => (o.kind === 'card' ? 'Card' : `${o.network} MoMo`);
const masked = (phone: string) => {
  const d = phone.replace(/\D/g, '');
  return `${d.slice(0, 3)} *** ${d.slice(-4)}`;
};
/** Full height under the navy title bar. The bottom bar is hidden on this page, so only the safe areas count. */
const FULL = 'min-h-[calc(100dvh-56px-var(--p-safe-top)-var(--p-safe-bottom))] lg:min-h-[calc(100dvh-56px)]';

type Person = { id: string; fullName: string; phone?: string; branchId?: string };
type Step = 'gift' | 'method' | 'review';
const STEPS: Step[] = ['gift', 'method', 'review'];
const TITLES: Record<Step, string> = { gift: 'How much would you like to give?', method: 'How will you pay?', review: 'Check and give' };

/**
 * M8, as a T5 step form: amount and what for > MoMo network or card > review with any fee > approve with the
 * provider > receipt (T8). Calm and still, as giving pages are (redesign Part 8): no drawings, no movement.
 * The branch's own accounts take the gift. The app never asks for a MoMo PIN and never sees card details.
 */
export function GiveFlow({ person, onBack }: { person: Person; onBack: () => void }) {
  const navigate = useNavigate();
  const { pledges } = useFinance();
  const { accounts, payments } = useGiving();
  const ledgerId: LedgerId = LEDGERS.some((l) => l.id === person.branchId) ? (person.branchId as LedgerId) : 'ahodwo';
  const branch = LEDGERS.find((l) => l.id === ledgerId)!.name;
  const options = useMemo(() => optionsFor(accounts, ledgerId), [accounts, ledgerId]);

  const [step, setStep] = useState<Step>('gift');
  const [category, setCategory] = useState<IncomeCategory>('Tithes');
  const [chipAmount, setChipAmount] = useState<number | null>(100);
  const [custom, setCustom] = useState('');
  const [optionKey, setOptionKey] = useState(options[0]?.key ?? '');
  const [phone, setPhone] = useState(person.phone ?? '');
  const [error, setError] = useState('');
  // A new key each time the review opens: tapping Give twice on one review starts one payment.
  const [attempt, setAttempt] = useState('');
  const [paymentId, setPaymentId] = useState('');

  const amount = chipAmount ? chipAmount * 100 : parseGhs(custom) ?? 0;
  const option = options.find((o) => o.key === optionKey) ?? options[0];
  const pledge = category === 'Pledges' ? pledges.find((p) => p.personId === person.id) : undefined;
  const payment = payments.find((p) => p.id === paymentId);
  const testMode = options.some((o) => o.account.testMode);

  if (!options.length)
    return (
      <Centered data-give-none>
        <Mark tone="blue" icon={Smartphone} />
        <h2 className="mt-5 text-p-title font-bold text-p-navy">Online giving is not set up for {branch} yet</h2>
        <p className="mt-2 max-w-xs text-p-body text-p-quiet">You can still give by MoMo, bank or at church.</p>
        <div className="mt-6 w-full max-w-sm">
          <Button onClick={() => navigate('/mobile/member?tab=give')}>See ways to give</Button>
        </div>
      </Centered>
    );

  if (payment) return <PaymentStatus payment={payment} person={person} branch={branch} pledge={!!pledge} onRetry={() => { setPaymentId(''); setStep('method'); }} onDone={onBack} />;

  const at = STEPS.indexOf(step);
  const { fee, total } = feeFor(option.account, amount);
  const next = () => {
    if (step === 'gift') {
      if (!(amount > 0)) return setError('Choose or enter an amount above 0.');
      setError('');
      return setStep('method');
    }
    if (step === 'method') {
      if (option.kind === 'momo' && !/^0\d{9}$/.test(phone.replace(/\D/g, ''))) return setError('Enter a 10 digit MoMo number, for example 055 219 4012.');
      setError('');
      setAttempt(`${person.id}-${Date.now().toString(36)}`);
      return setStep('review');
    }
    const r = startPayment(readGiving().payments, { key: attempt, option, amount, category, giverId: person.id, giverName: person.fullName, phone, pledgeId: pledge?.id }, new Date().toISOString());
    if (!r.ok) return setError(r.why);
    setError('');
    setPaymentId(r.payment.id);
    if (r.again) return;
    writeGiving({ payments: r.payments });
    simulateProvider(r.payment.id);
  };
  const back = () => {
    setError('');
    if (at === 0) return onBack();
    setStep(STEPS[at - 1]);
  };

  return (
    <div className={`-mx-4 -my-4 flex flex-col ${FULL}`} data-give-flow data-give-step={step}>
      <div className={`mx-auto w-full max-w-xl flex-1 space-y-6 pb-6 pt-4 ${gutter}`}>
        <div className="flex items-center gap-3">
          {at > 0 && (
            <button type="button" onClick={back} className={`p-press -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-p-body font-bold text-p-navy ${focusLight}`} data-give-back>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              Back
            </button>
          )}
          <div className="flex flex-1 gap-1.5" role="img" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= at ? 'bg-p-navy' : 'bg-p-line'}`} />
            ))}
          </div>
          {testMode && <span className="shrink-0 rounded-full bg-p-wait-soft px-2.5 py-1 text-p-label font-bold text-p-wait" data-give-test>Test mode</span>}
        </div>

        <h2 className="text-p-title font-bold text-p-navy">{TITLES[step]}</h2>

        {step === 'gift' && (
          <>
            <div className="rounded-p-hero bg-p-card px-5 py-6 text-center ring-1 ring-inset ring-p-line" aria-live="polite">
              <p className="text-p-label font-bold text-p-quiet">Your gift</p>
              <p className="mt-1 text-p-amount font-bold tabular-nums text-p-navy" data-give-amount-shown>{amount > 0 ? fmtGhs(amount) : 'GHS 0.00'}</p>
              <p className="mt-1 text-p-label font-medium text-p-quiet">For {branch}</p>
            </div>
            <div>
              <div className="grid grid-cols-4 gap-2" role="group" aria-label="Amount in cedis">
                {CHIPS.map((c) => (
                  <button key={c} type="button" aria-pressed={chipAmount === c} onClick={() => { setChipAmount(c); setCustom(''); }} className={`${chip(chipAmount === c)} px-0 tabular-nums`}>
                    {c}
                  </button>
                ))}
              </div>
              <TextField className="mt-3" label="Or enter an amount (GHS)" inputMode="decimal" placeholder="For example 150" value={custom} onChange={(e) => { setCustom(e.target.value); setChipAmount(null); }} data-give-amount />
            </div>
            <fieldset>
              <legend className="mb-2 text-p-body font-bold text-p-navy">What is it for?</legend>
              <div className="flex flex-wrap gap-2">
                {ONLINE_CATEGORIES.map((c) => (
                  <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>
                    {SHORT[c] ?? c}
                  </button>
                ))}
              </div>
              {category === 'Pledges' && <p className="mt-2 text-p-label font-medium text-p-quiet">{pledge ? 'Counts towards your Building fund pledge.' : 'You have no pledge on record, so this is recorded as a pledge gift.'}</p>}
            </fieldset>
          </>
        )}

        {step === 'method' && (
          <>
            <div className="space-y-3" role="radiogroup" aria-label="Ways to pay">
              {options.map((o) => (
                <ChoiceCard
                  key={o.key}
                  name="give-pay"
                  value={o.key}
                  icon={o.kind === 'card' ? CreditCard : Smartphone}
                  title={optionName(o)}
                  detail={o.kind === 'card' ? `On ${PROVIDERS[o.account.provider].name}'s secure page` : `Approve on your phone · ${PROVIDERS[o.account.provider].name}`}
                  checked={option.key === o.key}
                  onChange={() => setOptionKey(o.key)}
                  data-give-option={o.key}
                />
              ))}
            </div>
            {option.kind === 'momo' && (
              <TextField
                label={`${option.network} MoMo number`}
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                hint={testMode ? 'Test mode: a number ending 0000 fails, 1111 is cancelled and 2222 waits.' : 'The prompt to approve goes to this number.'}
                data-give-phone
              />
            )}
          </>
        )}

        {step === 'review' && (
          <section className={`${card} overflow-hidden`} data-give-summary>
            <div className="bg-p-soft-blue px-5 py-5 text-center">
              <p className="text-p-label font-bold text-p-navy">You pay</p>
              <p className="mt-1 text-p-amount font-bold tabular-nums text-p-navy">{fmtGhs(total)}</p>
            </div>
            <dl className="divide-y divide-p-line px-5">
              <Row k="Gift" v={`${fmtGhs(amount)} ${words(category)}`} />
              <Row k="For" v={branch} />
              <Row k="Pay with" v={`${optionName(option)}${option.kind === 'momo' ? ` ${masked(phone)}` : ''}`} />
              <Row k="Fee" v={fee === 0 ? 'None' : total > amount ? `${fmtGhs(fee)}, added to your payment` : `${fmtGhs(fee)}, paid by the church`} />
            </dl>
          </section>
        )}
        {step === 'review' && (
          <p className="flex items-start gap-2 text-p-label font-medium text-p-quiet">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-p-navy" aria-hidden="true" />
            {option.kind === 'momo' ? 'You approve on your phone’s own MoMo prompt. The church never asks for your PIN.' : `You enter card details on ${PROVIDERS[option.account.provider].name}’s secure page, not in this app.`}
          </p>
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
          <Button onClick={next} data-give-next={step === 'gift' ? '' : undefined} data-give-review={step === 'method' ? '' : undefined} data-give-pay={step === 'review' ? '' : undefined}>
            {step === 'review' ? `Give ${fmtGhs(total)}` : 'Next'}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Waiting, then the provider's answer. One screen per state, each with one next step. */
function PaymentStatus({ payment, person, branch, pledge, onRetry, onDone }: { payment: OnlinePayment; person: Person; branch: string; pledge: boolean; onRetry: () => void; onDone: () => void }) {
  const provider = PROVIDERS[payment.provider].name;
  const paidWith = payment.kind === 'momo' ? `${payment.network} MoMo ${payment.phoneMasked}` : 'Card';

  if (payment.state === 'successful')
    return (
      <div className={`-mx-4 -my-4 flex flex-col ${FULL}`} data-give-status="successful">
        {/* T8 on navy, then the receipt on the light sheet pulled up over it (redesign Part 3). */}
        <SuccessScreen still fill={false} className="!min-h-96 !rounded-none !pb-20" title={`Thank you, ${person.fullName.split(' ')[0]}`} detail={`${fmtGhs(payment.amount)} ${words(payment.category)} received for ${branch}.`} />
        <div className={`relative -mt-7 flex flex-1 flex-col rounded-t-p-sheet bg-p-page pt-6 ${gutter}`} style={{ paddingBottom: 'calc(16px + var(--p-safe-bottom))' }}>
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
            <h2 className="mb-2 px-1 text-p-body font-bold text-p-navy">Receipt</h2>
            <dl className={`${card} divide-y divide-p-line px-4`}>
              <Row k="Reference" v={payment.providerRef ?? payment.reference} />
              <Row k="Paid with" v={paidWith} />
              <Row k="Through" v={provider} />
              {payment.fee > 0 && <Row k="Fee" v={payment.total > payment.amount ? `${fmtGhs(payment.fee)}, added by you` : `${fmtGhs(payment.fee)}, paid by the church`} />}
              {pledge && <Row k="Counts towards" v="Building fund pledge" />}
              <Row k="Receipt" v={payment.receiptNo ? `SMS sent · ${payment.receiptNo}` : 'In your giving history'} />
            </dl>
            <div className="mt-auto pt-6">
              <Button onClick={onDone} data-give-done>Done</Button>
            </div>
          </div>
        </div>
      </div>
    );

  if (payment.state === 'waiting')
    return (
      <Centered role="status" aria-live="polite" data-give-status="waiting">
        <Mark tone="blue" icon={payment.kind === 'momo' ? Smartphone : CreditCard} />
        <p className="mt-5 text-p-label font-bold text-p-quiet">{fmtGhs(payment.total)} · {paidWith}</p>
        <h2 className="mt-1 text-p-title font-bold text-p-navy">{payment.kind === 'momo' ? 'Approve on your phone' : `Finish on the ${provider} page`}</h2>
        <p className="mt-2 max-w-xs text-p-body text-p-text">
          {payment.kind === 'momo' ? 'A MoMo prompt is on its way. Enter your PIN on that prompt only. The church never asks for it.' : `Card details go on ${provider}'s secure page, never in this app.`}
        </p>
        <p className="mt-6 text-p-label font-medium text-p-quiet">Waiting for {provider} to confirm. Keep this screen open.</p>
      </Centered>
    );

  if (payment.state === 'checking')
    return (
      <Centered data-give-status="checking">
        <Mark tone="amber" icon={Clock} />
        <h2 className="mt-5 text-p-title font-bold text-p-navy">Still checking with {provider}</h2>
        <p className="mt-2 max-w-xs text-p-body text-p-text">Please do not pay again. If money left your wallet, the gift shows in your history once {provider} confirms it.</p>
        <div className="mt-6 w-full max-w-sm space-y-3">
          <Button onClick={() => writeGiving({ payments: checkAgain(readGiving().payments, payment.id, new Date().toISOString()) })} data-give-check>Check again</Button>
          <Button tone="white" onClick={onDone}>Close</Button>
        </div>
      </Centered>
    );

  return (
    <Centered data-give-status={payment.state}>
      <Mark tone="rose" icon={XCircle} />
      <h2 className="mt-5 text-p-title font-bold text-p-navy">{payment.state === 'failed' ? 'The payment did not go through' : 'The payment was cancelled'}</h2>
      <p className="mt-2 max-w-xs text-p-body text-p-text">{payment.reason ?? 'Nothing was taken.'} Nothing was recorded.</p>
      <div className="mt-6 w-full max-w-sm space-y-3">
        <Button onClick={onRetry} data-give-retry>Try again</Button>
        <Button tone="white" onClick={onDone}>Close</Button>
      </div>
    </Centered>
  );
}

function Centered({ children, ...rest }: { children: ReactNode; role?: string; 'aria-live'?: 'polite'; [k: `data-${string}`]: string }) {
  return (
    <div className={`-mx-4 -my-4 flex flex-col items-center justify-center py-10 text-center ${gutter} ${FULL}`} {...rest}>
      {children}
    </div>
  );
}

const MARK = { blue: 'bg-p-soft-blue text-p-navy', amber: 'bg-p-wait-soft text-p-wait', rose: 'bg-p-stop-soft text-p-stop' };
function Mark({ tone, icon: Icon }: { tone: keyof typeof MARK; icon: typeof Clock }) {
  return (
    <span className={`flex h-20 w-20 items-center justify-center rounded-full ${MARK[tone]}`} aria-hidden="true">
      <Icon className="h-9 w-9" strokeWidth={2} />
    </span>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 py-3 text-p-body">
      <dt className="shrink-0 text-p-quiet">{k}</dt>
      <dd className="min-w-0 text-right font-semibold tabular-nums text-p-navy">{v}</dd>
    </div>
  );
}
