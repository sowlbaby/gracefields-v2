import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CreditCard, Loader2, ShieldCheck, Smartphone, XCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { IncomeCategory, LEDGERS, LedgerId, ONLINE_CATEGORIES, fmtGhs, parseGhs } from '../../data/financeData';
import { checkAgain, feeFor, optionsFor, PayOption, PROVIDERS, startPayment } from '../../giving/giving';
import { readGiving, simulateProvider, useGiving, writeGiving } from '../../giving/store';
import { Button, StatusPill } from '../../components/pwa';
import { ErrorText, Note, card, field, label } from '../../components/member/memberUi';

const CHIPS = [50, 100, 200, 500];
const SHORT: Partial<Record<IncomeCategory, string>> = { 'General offerings': 'Offering', 'Missions/outreaches/crusades': 'Missions', 'Welfare income': 'Welfare' };
const words = (c: IncomeCategory) => (c === 'General offerings' ? 'offering' : (SHORT[c] ?? c).toLowerCase());
const chip = (on: boolean) => `p-press min-h-11 rounded-full px-4 text-p-body font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${on ? 'bg-p-navy text-p-on-navy' : 'bg-p-soft-blue text-p-navy'}`;
const optionName = (o: PayOption) => (o.kind === 'card' ? 'Card' : `${o.network} MoMo`);

type Person = { id: string; fullName: string; phone?: string; branchId?: string };
type Step = 'gift' | 'method' | 'review' | 'status';

/**
 * M8: amount > category > MoMo network or card > review with any fee > approve with the provider > receipt.
 * The branch's own accounts take the gift. The app never asks for a MoMo PIN and never sees card details:
 * MoMo is approved on the phone's own prompt and cards on the provider's page.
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
      <div className="mx-auto max-w-xl space-y-4" data-give-none>
        <Header title="Give" onBack={onBack} />
        <section className={`${card} p-5`}>
          <p className="text-p-lead font-bold text-p-navy">Online giving is not set up for {branch} yet</p>
          <p className="mt-1 text-p-body text-p-text">You can still give by MoMo, bank or at church.</p>
          <Button className="mt-4" onClick={() => navigate('/mobile/member?tab=give')}>See ways to give</Button>
        </section>
      </div>
    );

  const toMethod = () => {
    if (!(amount > 0)) return setError('Choose or enter an amount above 0.');
    setError('');
    setStep('method');
  };
  const toReview = () => {
    if (option.kind === 'momo' && !/^0\d{9}$/.test(phone.replace(/\D/g, ''))) return setError('Enter a 10 digit MoMo number, for example 055 219 4012.');
    setError('');
    setAttempt(`${person.id}-${Date.now().toString(36)}`);
    setStep('review');
  };
  const give = () => {
    const r = startPayment(readGiving().payments, { key: attempt, option, amount, category, giverId: person.id, giverName: person.fullName, phone, pledgeId: pledge?.id }, new Date().toISOString());
    if (!r.ok) return setError(r.why);
    setError('');
    setPaymentId(r.payment.id);
    setStep('status');
    if (r.again) return;
    writeGiving({ payments: r.payments });
    simulateProvider(r.payment.id);
  };

  if (step === 'status' && payment) {
    const provider = PROVIDERS[payment.provider].name;
    if (payment.state === 'waiting')
      return (
        <div className="mx-auto max-w-xl" data-give-status="waiting">
          <section className={`${card} flex flex-col items-center gap-3 p-6 text-center`} role="status">
            <Loader2 className="h-10 w-10 animate-spin text-p-navy motion-reduce:animate-none" aria-hidden="true" />
            <p className="text-p-title font-bold text-p-navy">{payment.kind === 'momo' ? 'Approve on your phone' : `Finish on the ${provider} page`}</p>
            <p className="text-p-body text-p-text">
              {payment.kind === 'momo' ? `A prompt for ${fmtGhs(payment.total)} goes to ${payment.phoneMasked}. Enter your PIN on that prompt only. The church never asks for it.` : `Card details go on ${provider}'s secure page, never in this app.`}
            </p>
            <p className="text-p-label font-medium text-p-quiet">Waiting for {provider} to confirm…</p>
          </section>
        </div>
      );
    if (payment.state === 'successful')
      return (
        <div className="mx-auto max-w-xl" data-give-status="successful">
          <section className={`${card} flex flex-col items-center gap-2 p-6 text-center`}>
            <CheckCircle2 className="h-12 w-12 text-p-ok" aria-hidden="true" />
            <p className="text-p-title font-bold text-p-navy">Thank you, {person.fullName.split(' ')[0]}</p>
            <p className="text-p-body text-p-text">{fmtGhs(payment.amount)} {words(payment.category)} received for {branch}</p>
            <dl className="mt-2 w-full space-y-2 rounded-p-ctl bg-p-page p-4 text-left text-p-label">
              <Row k="Reference" v={payment.providerRef ?? payment.reference} />
              <Row k="Paid with" v={`${payment.kind === 'momo' ? `${payment.network} MoMo ${payment.phoneMasked}` : 'Card'} · ${provider}`} />
              {payment.fee > 0 && <Row k="Fee" v={payment.total > payment.amount ? `${fmtGhs(payment.fee)}, added by you` : `${fmtGhs(payment.fee)}, paid by the church`} />}
              {pledge && <Row k="Counts towards" v="Building fund pledge" />}
              <Row k="Receipt" v={payment.receiptNo ? `SMS sent · ${payment.receiptNo}` : 'In your giving history'} />
            </dl>
            <Button className="mt-3" onClick={onBack} data-give-done>Done</Button>
          </section>
        </div>
      );
    if (payment.state === 'checking')
      return (
        <div className="mx-auto max-w-xl" data-give-status="checking">
          <section className={`${card} flex flex-col items-center gap-3 p-6 text-center`}>
            <StatusPill tone="wait">Still checking</StatusPill>
            <p className="text-p-title font-bold text-p-navy">We have not heard back from {provider} yet</p>
            <p className="text-p-body text-p-text">Do not pay again. If money left your wallet, the gift will show here once {provider} confirms it.</p>
            <Button onClick={() => writeGiving({ payments: checkAgain(readGiving().payments, payment.id, new Date().toISOString()) })} data-give-check>Check again</Button>
            <Button tone="white" onClick={onBack}>Close</Button>
          </section>
        </div>
      );
    return (
      <div className="mx-auto max-w-xl" data-give-status={payment.state}>
        <section className={`${card} flex flex-col items-center gap-3 p-6 text-center`}>
          <XCircle className="h-12 w-12 text-p-stop" aria-hidden="true" />
          <p className="text-p-title font-bold text-p-navy">{payment.state === 'failed' ? 'The payment did not go through' : 'The payment was cancelled'}</p>
          <p className="text-p-body text-p-text">{payment.reason ?? 'Nothing was taken.'} Nothing was recorded.</p>
          <Button onClick={() => setStep('method')} data-give-retry>Try again</Button>
          <Button tone="white" onClick={onBack}>Close</Button>
        </section>
      </div>
    );
  }

  const { fee, total } = option ? feeFor(option.account, amount) : { fee: 0, total: amount };

  return (
    <div className="mx-auto max-w-xl space-y-5" data-give-flow>
      <Header title={step === 'gift' ? 'Give' : step === 'method' ? 'Pay with' : 'Check and give'} onBack={step === 'gift' ? onBack : () => setStep(step === 'review' ? 'method' : 'gift')} />
      {testMode && <Note>Test mode: payments are simulated and no money moves. A number ending 0000 fails, 1111 is cancelled and 2222 waits.</Note>}

      {step === 'gift' && (
        <>
          <fieldset>
            <legend className={label}>What for</legend>
            <div className="flex flex-wrap gap-2">
              {ONLINE_CATEGORIES.map((c) => (
                <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>
                  {SHORT[c] ?? c}
                </button>
              ))}
            </div>
            {category === 'Pledges' && <p className="mt-2 text-p-label font-medium text-p-quiet">{pledge ? 'Counts towards your Building fund pledge.' : 'You have no pledge on record; this is recorded as a pledge gift.'}</p>}
          </fieldset>
          <fieldset>
            <legend className={label}>Amount</legend>
            <div className="grid grid-cols-4 gap-2">
              {CHIPS.map((c) => (
                <button key={c} type="button" aria-pressed={chipAmount === c} onClick={() => { setChipAmount(c); setCustom(''); }} className={`${chip(chipAmount === c)} tabular-nums`}>
                  {c}
                </button>
              ))}
            </div>
            <input aria-label="Other amount in cedis" inputMode="decimal" placeholder="Other amount (GHS)" value={custom} onChange={(e) => { setCustom(e.target.value); setChipAmount(null); }} className={`${field} mt-2 tabular-nums`} data-give-amount />
          </fieldset>
          <ErrorText>{error}</ErrorText>
          <Button onClick={toMethod} data-give-next>Next</Button>
        </>
      )}

      {step === 'method' && (
        <>
          <ul className="space-y-2" aria-label="Ways to pay">
            {options.map((o) => (
              <li key={o.key}>
                <button type="button" aria-pressed={option.key === o.key} onClick={() => setOptionKey(o.key)} className={`${card} p-press flex min-h-16 w-full items-center gap-3 px-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${option.key === o.key ? 'border-2 border-p-navy' : ''}`} data-give-option={o.key}>
                  {o.kind === 'card' ? <CreditCard className="h-6 w-6 shrink-0 text-p-navy" aria-hidden="true" /> : <Smartphone className="h-6 w-6 shrink-0 text-p-navy" aria-hidden="true" />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-p-body font-bold text-p-navy">{optionName(o)}</span>
                    <span className="block text-p-label font-medium text-p-quiet">Through {PROVIDERS[o.account.provider].name}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {option.kind === 'momo' && (
            <div>
              <label htmlFor="give-phone" className={label}>{option.network} MoMo number</label>
              <input id="give-phone" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${field} tabular-nums`} data-give-phone />
            </div>
          )}
          <ErrorText>{error}</ErrorText>
          <Button onClick={toReview} data-give-review>Next</Button>
        </>
      )}

      {step === 'review' && (
        <>
          <dl className={`${card} space-y-3 p-5 text-p-body`} data-give-summary>
            <Row k="Gift" v={`${fmtGhs(amount)} ${words(category)}`} />
            <Row k="For" v={branch} />
            <Row k="Pay with" v={`${optionName(option)}${option.kind === 'momo' ? ` ${phone.replace(/\D/g, '').slice(0, 3)} *** ${phone.replace(/\D/g, '').slice(-4)}` : ''}`} />
            <Row k="Fee" v={fee === 0 ? 'None' : total > amount ? `${fmtGhs(fee)}, added to your payment` : `${fmtGhs(fee)}, paid by the church`} />
            <div className="border-t border-p-line pt-3">
              <Row k="You pay" v={fmtGhs(total)} strong />
            </div>
          </dl>
          <ErrorText>{error}</ErrorText>
          <Button onClick={give} data-give-pay>Give {fmtGhs(total)}</Button>
          <p className="flex items-start gap-1.5 text-p-label font-medium text-p-quiet">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {option.kind === 'momo' ? 'You approve on your phone’s own MoMo prompt. Never share your PIN with anyone.' : `You enter card details on ${PROVIDERS[option.account.provider].name}’s secure page, not in this app.`}
          </p>
        </>
      )}
    </div>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onBack} aria-label="Back" className="p-press flex h-11 w-11 items-center justify-center rounded-full hover:bg-p-page focus-visible:outline-2 focus-visible:outline-p-navy">
        <ArrowLeft className="h-5 w-5 text-p-navy" aria-hidden="true" />
      </button>
      <h1 className="flex-1 text-p-title font-bold text-p-navy">{title}</h1>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-p-quiet">{k}</dt>
      <dd className={`text-right tabular-nums text-p-navy ${strong ? 'text-p-lead font-bold' : 'font-semibold'}`}>{v}</dd>
    </div>
  );
}
