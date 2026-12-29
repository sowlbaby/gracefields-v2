import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarPlus, Landmark, Smartphone, UserPlus, Wallet } from 'lucide-react';
import { useServices } from '../../context/ServicesContext';
import { useEventRegs } from '../../context/EventRegContext';
import { FormField, PayMethod, SVC_TODAY, eventSetup, fmtDay } from '../../data/servicesData';
import { EVENT_BANK, EVENT_MOMO, Registration, holdsPlace, regGate } from '../../data/eventRegData';
import { eventDates } from '../../components/services/eventsUi';
import { QrCode, RegistrationField, fieldError, visibleFields } from '../../components/services/registrationUi';
import { Goer, REG_TONE, REG_WORDS, canSee, myRegs, regPersonId, ticketFor, whoCanGo } from '../../member/events';
import { useMemberAccount } from '../../member/useMemberApp';
import { BottomSheet, Button, ChoiceCard, EmptyState, StatusPill, SuccessScreen } from '../../components/pwa';
import { CheckCard, ErrorText, Note, card, field, label } from '../../components/member/memberUi';
import { calendarFile } from './ServicesTab';

type Step = 'who' | 'questions' | 'consent' | 'review' | 'pay';
const TITLES: Record<Step, string> = { who: 'Who is going?', questions: 'A few questions', consent: 'Parent or guardian', review: 'Check and confirm', pay: 'How will you pay?' };
/** Used when the event form has no guardian question but someone under 18 is going. */
const GUARDIAN: FormField = { id: 'f-guardian', kind: 'guardian', label: 'Parent or guardian', required: true, visibleTo: 'Registrant' };
const AGREE = 'm-guardian-agrees';
const PAY_WAYS: { m: PayMethod; title: string; detail: string; icon: typeof Wallet }[] = [
  { m: 'Cash', title: 'At church', detail: 'Pay the event team or the finance desk after service', icon: Wallet },
  { m: 'MoMo', title: 'Mobile money', detail: `Send to ${EVENT_MOMO.number} (${EVENT_MOMO.name}), then add the transaction ID`, icon: Smartphone },
  { m: 'Bank', title: 'Bank transfer', detail: `${EVENT_BANK.bank} · ${EVENT_BANK.account}`, icon: Landmark },
];
const digits = (s: string) => s.replace(/\D/g, '');
let seq = 0;

/** E2 registration (T5): who is going > questions > guardian consent if under 18 > review > payment > confirmation with QR. */
export function EventRegister() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const a = useMemberAccount();
  const { events } = useServices();
  const { regs, register } = useEventRegs();
  const e = events.find((x) => x.id === params.get('id'));
  const already = useMemo(() => new Set(myRegs(regs, a).filter((r) => r.eventId === e?.id && r.status !== 'Cancelled').map((r) => r.name)), [regs, a, e?.id]);
  const options = useMemo(() => whoCanGo(a).filter((g) => !already.has(g.name)), [a, already]);
  const [chosen, setChosen] = useState<Goer[]>([]);
  const [step, setStep] = useState<Step>('who');
  const [adding, setAdding] = useState(false);
  const [method, setMethod] = useState<PayMethod | ''>('');
  const [reference, setReference] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ regs: Registration[]; message: string } | null>(null);

  if (!e || !canSee(e, a)) return <EmptyState art="calendar" title="Event not found" detail="It may have ended or the link is wrong." />;
  const x = eventSetup(e);
  const g = regGate(e, regs.filter((r) => r.eventId === e.id));
  if (done) return <Done e={e} result={done} />;
  if (g.state !== 'open' && g.state !== 'waitlist') return <EmptyState art="calendar" title={e.name} detail={g.text} action={<Button tone="white" onClick={() => navigate(`/mobile/member?tab=event&id=${e.id}`)}>Back to the event</Button>} />;

  const tickets = x.tickets.filter((t) => !t.until || SVC_TODAY <= t.until);
  const price = (p: Goer) => (x.paid ? tickets.find((t) => t.id === p.ticketId)?.price ?? 0 : 0);
  const total = chosen.reduce((n, p) => n + price(p), 0);
  const left = x.reg.capacity - regs.filter((r) => r.eventId === e.id && holdsPlace(r)).length;
  const waiting = g.state === 'waitlist' || left < chosen.length;
  const asks = (p: Goer) => visibleFields(x.form, p.age, p.answers).filter((f) => f.kind !== 'guardian' && f.kind !== 'consent');
  const consents = (p: Goer) => {
    const f = visibleFields(x.form, p.age, p.answers).filter((v) => v.kind === 'guardian' || v.kind === 'consent');
    return p.age < 18 && !f.some((v) => v.kind === 'guardian') ? [GUARDIAN, ...f] : f;
  };
  // An adult booking a child agrees for them; a teen booking alone gives a parent's number instead.
  const needsAgree = (p: Goer) => p.age < 18 && a.age >= 18;
  const steps: Step[] = ['who', ...(chosen.some((p) => asks(p).length) ? ['questions' as const] : []), ...(chosen.some((p) => consents(p).length) ? ['consent' as const] : []), 'review', ...(total > 0 && !waiting ? ['pay' as const] : [])];
  const at = steps.indexOf(step);

  const pick = (o: Goer, on: boolean) => {
    if (!on) return setChosen(chosen.filter((p) => p.key !== o.key));
    const answers = { ...o.answers };
    if (o.age < 18 && a.age >= 18) answers['f-guardian'] = `${a.fullName} · ${a.phone}`;
    setChosen([...chosen, { ...o, ticketId: ticketFor(tickets, o.age), answers }]);
  };
  const update = (key: string, patch: Partial<Goer>) => setChosen((all) => all.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const errorsOf = (p: Goer, fields: FormField[]) => {
    const out: Record<string, string> = {};
    for (const f of fields) {
      const why = fieldError(f, p.answers[f.id]);
      if (why) out[f.id] = why;
    }
    return out;
  };
  const problem = (): string => {
    if (step === 'who') {
      if (!chosen.length) return 'Choose who is going.';
      for (const p of chosen) {
        if (x.reg.who === 'Age range' && (p.age < x.reg.ageMin || p.age > x.reg.ageMax)) return `${p.name} is outside the ${x.reg.ageMin} to ${x.reg.ageMax} age range.`;
        if (x.reg.who === 'Members only' && p.contact === 'New visitor') return 'This event is for members only.';
      }
      if (!x.reg.others && chosen.length > 1) return 'This event takes one person per registration.';
    }
    if (step === 'questions' && chosen.some((p) => Object.keys(errorsOf(p, asks(p))).length)) return 'Some answers are missing.';
    if (step === 'consent') {
      if (chosen.some((p) => Object.keys(errorsOf(p, consents(p))).length)) return 'Some answers are missing.';
      if (chosen.some((p) => needsAgree(p) && p.answers[AGREE] !== 'Yes')) return 'Tick to agree for each child.';
    }
    if (step === 'pay') {
      if (!method) return 'Choose how you will pay.';
      if (method !== 'Cash' && !reference.trim()) return `Add the ${method === 'MoMo' ? 'MoMo transaction ID' : 'bank reference'} so the Treasurer can match it.`;
    }
    return '';
  };
  const next = () => {
    setShowErrors(true);
    const why = problem();
    setError(why);
    if (why) return;
    setShowErrors(false);
    if (at < steps.length - 1) return setStep(steps[at + 1]);
    const people = chosen.map(({ key: _k, relation: _r, typed: _t, ...p }) => p);
    const res = register(e.id, people, { method: total > 0 && !waiting ? (method as PayMethod) : 'Free', reference: reference.trim() || undefined }, a.fullName, a.fullName, regPersonId(a));
    if (typeof res === 'string') return setError(res);
    setDone(res);
  };
  const back = () => {
    setError('');
    setShowErrors(false);
    if (at > 0) setStep(steps[at - 1]);
    else navigate(`/mobile/member?tab=event&id=${e.id}`);
  };
  const nextLabel = at < steps.length - 1 ? 'Next' : waiting ? 'Join the waitlist' : total > 0 ? 'Confirm and register' : 'Confirm registration';

  return (
    <div className="-mx-4 -my-4 flex min-h-[calc(100dvh-56px-var(--p-bar)-var(--p-safe-top)-var(--p-safe-bottom))] flex-col lg:min-h-[calc(100dvh-56px)]" data-event-register={e.id} data-reg-step={step}>
      <div className="mx-auto w-full max-w-xl flex-1 space-y-5 px-4 pt-5 p-sm:px-5">
        <div className="flex gap-1.5" aria-label={`Step ${at + 1} of ${steps.length}`} role="img">
          {steps.map((s, i) => <span key={s} className={`h-2 flex-1 rounded-full ${i <= at ? 'bg-p-navy' : 'bg-p-line'}`} data-progress={i <= at ? 'on' : 'off'} />)}
        </div>
        <div>
          <p className="text-p-label font-bold text-p-quiet">{e.name} · {eventDates(e)}</p>
          <h2 className="text-p-title font-bold text-p-navy">{TITLES[step]}</h2>
        </div>

        {step === 'who' && (
          <div className="space-y-3" data-reg-who>
            {options.map((o) => (
              <CheckCard key={o.key} checked={chosen.some((p) => p.key === o.key)} onChange={(on) => pick(o, on)} detail={`${o.relation} · ${o.age} years`} data-goer={o.key}>{o.name}</CheckCard>
            ))}
            {chosen.filter((p) => p.typed).map((p) => (
              <CheckCard key={p.key} checked onChange={() => pick(p, false)} detail={`Someone else · ${p.age} years`} data-goer={p.key}>{p.name}</CheckCard>
            ))}
            {already.size > 0 && <p className="text-p-label font-medium text-p-quiet">Already registered: {[...already].join(', ')}.</p>}
            {x.reg.others && (
              <button type="button" onClick={() => setAdding(true)} className="p-press flex min-h-14 w-full items-center justify-center gap-2 rounded-p-card border-2 border-dashed border-p-line text-p-body font-bold text-p-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-goer-add>
                <UserPlus className="h-5 w-5" aria-hidden="true" />Someone else
              </button>
            )}
            {x.paid && tickets.length > 1 && chosen.length > 0 && (
              <section className="space-y-3 pt-2" aria-label="Tickets">
                <h3 className="text-p-lead font-bold text-p-navy">Tickets</h3>
                {chosen.map((p) => (
                  <div key={p.key} className={`${card} p-4`}>
                    <p className="mb-2 text-p-body font-semibold text-p-navy">{p.name}</p>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Ticket for ${p.name}`}>
                      {tickets.map((t) => (
                        <button key={t.id} type="button" role="radio" aria-checked={p.ticketId === t.id} onClick={() => update(p.key, { ticketId: t.id })} className={`p-press min-h-12 rounded-p-ctl px-3 text-left text-p-label font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${p.ticketId === t.id ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`} data-ticket={t.id}>
                          {t.name}<span className="block font-medium opacity-80">GHS {t.price}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            )}
          </div>
        )}

        {step === 'questions' && chosen.map((p) => {
          const fields = asks(p);
          if (!fields.length) return null;
          const errs = showErrors ? errorsOf(p, fields) : {};
          return (
            <section key={p.key} className={`${card} space-y-4 p-4`} aria-label={p.name} data-reg-questions={p.key}>
              {chosen.length > 1 && <p className="text-p-lead font-semibold text-p-navy">{p.name}</p>}
              {fields.map((f) => <RegistrationField key={f.id} idPrefix={p.key} f={f} value={p.answers[f.id] ?? ''} error={errs[f.id]} onChange={(v) => update(p.key, { answers: { ...p.answers, [f.id]: v } })} />)}
            </section>
          );
        })}

        {step === 'consent' && chosen.map((p) => {
          const fields = consents(p);
          if (!fields.length) return null;
          const errs = showErrors ? errorsOf(p, fields) : {};
          return (
            <section key={p.key} className={`${card} space-y-4 p-4`} aria-label={p.name} data-reg-consent={p.key}>
              <p className="text-p-lead font-semibold text-p-navy">{p.name}{p.age < 18 ? `, ${p.age}` : ''}</p>
              {p.age < 18 && !needsAgree(p) && <p className="text-p-body text-p-quiet">You are under 18. Add your parent's or guardian's name and phone. We text them about this event.</p>}
              {fields.map((f) => <RegistrationField key={f.id} idPrefix={`c-${p.key}`} f={f} value={p.answers[f.id] ?? ''} error={errs[f.id]} onChange={(v) => update(p.key, { answers: { ...p.answers, [f.id]: v } })} />)}
              {needsAgree(p) && (
                <CheckCard checked={p.answers[AGREE] === 'Yes'} onChange={(on) => update(p.key, { answers: { ...p.answers, [AGREE]: on ? 'Yes' : '' } })} data-guardian-agree={p.key}>
                  I am {p.name.split(' ')[0]}'s parent or guardian and I agree to them going.
                </CheckCard>
              )}
            </section>
          );
        })}

        {step === 'review' && (
          <section className={`${card} p-4`} data-reg-review>
            <ul className="divide-y divide-p-line">
              {chosen.map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-p-body font-semibold text-p-navy">{p.name}</p>
                    <p className="text-p-label font-medium text-p-quiet">{x.paid ? tickets.find((t) => t.id === p.ticketId)?.name : 'Free'} · {p.age} years</p>
                  </div>
                  {x.paid && <span className="text-p-body font-bold tabular-nums text-p-navy">GHS {price(p)}</span>}
                </li>
              ))}
            </ul>
            {x.paid && <p className="flex justify-between border-t border-p-line pt-3 text-p-lead font-bold text-p-navy" data-reg-total><span>Total</span><span className="tabular-nums">GHS {total}</span></p>}
          </section>
        )}
        {step === 'review' && waiting && <Note>The event is full. You join the waitlist together and pay only if places open. We will text you.</Note>}
        {step === 'review' && !waiting && x.reg.approval && <Note>The event team approves each registration. We will text you when it is approved.</Note>}
        {step === 'review' && !waiting && x.partial && total > 0 && <Note>You can pay part now. The balance is due by {fmtDay(x.reg.closes, { day: 'numeric', month: 'long' })}.</Note>}

        {step === 'pay' && (
          <div className="space-y-3" data-reg-pay>
            {PAY_WAYS.filter((w) => x.methods.includes(w.m)).map((w) => (
              <ChoiceCard key={w.m} name="pay" value={w.m} icon={w.icon} title={w.title} detail={w.detail} checked={method === w.m} onChange={() => { setMethod(w.m); setError(''); }} data-pay={w.m} />
            ))}
            {method && method !== 'Cash' && (
              <div>
                <label htmlFor="reg-ref" className={label}>{method === 'MoMo' ? 'MoMo transaction ID' : 'Bank reference'}</label>
                <input id="reg-ref" value={reference} onChange={(ev) => setReference(ev.target.value)} className={field} inputMode={method === 'MoMo' ? 'numeric' : 'text'} />
                <p className="mt-1.5 text-p-label font-medium text-p-quiet">The Treasurer matches it, then you get an SMS receipt. Never share your MoMo PIN.</p>
              </div>
            )}
          </div>
        )}
        <ErrorText>{error}</ErrorText>
        <div className="h-4" aria-hidden="true" />
      </div>
      <div className="sticky bottom-0 mt-auto border-t border-p-line bg-p-card px-4 py-3 p-sm:px-5">
        <div className="mx-auto grid max-w-xl grid-cols-[auto_1fr] gap-2">
          <Button tone="white" block={false} onClick={back} data-reg-back>Back</Button>
          <Button onClick={next} data-reg-next>{nextLabel}</Button>
        </div>
      </div>
      {adding && <AddSomeone onClose={() => setAdding(false)} onAdd={(p) => { setChosen([...chosen, { ...p, ticketId: ticketFor(tickets, p.age) }]); setAdding(false); }} />}
    </div>
  );
}

function AddSomeone({ onClose, onAdd }: { onClose: () => void; onAdd: (p: Goer) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | ''>('');
  const [error, setError] = useState('');
  const add = () => {
    if (!name.trim() || !Number(age) || !gender) return setError('Add their name, age and gender.');
    if (digits(phone).length < 9) return setError('Add their phone number.');
    onAdd({ key: `x${seq++}`, relation: 'Someone else', typed: true, name: name.trim(), phone, age: Number(age), gender, branch: 'Visitor', contact: 'New visitor', answers: {} });
  };
  return (
    <BottomSheet open title="Someone else" onClose={onClose}>
      <div className="space-y-4" data-goer-form>
        <div><label htmlFor="sx-name" className={label}>Full name</label><input id="sx-name" value={name} onChange={(e) => setName(e.target.value)} className={field} autoComplete="off" /></div>
        <div><label htmlFor="sx-phone" className={label}>Phone</label><input id="sx-phone" value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} className={field} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="sx-age" className={label}>Age</label><input id="sx-age" value={age} inputMode="numeric" maxLength={3} onChange={(e) => setAge(digits(e.target.value))} className={field} /></div>
          <div>
            <p className={label}>Gender</p>
            <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Gender">
              {(['Female', 'Male'] as const).map((gv) => <button key={gv} type="button" role="radio" aria-checked={gender === gv} onClick={() => setGender(gv)} className={`p-press min-h-12 rounded-p-ctl text-p-label font-bold ${gender === gv ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`}>{gv}</button>)}
            </div>
          </div>
        </div>
        <p className="text-p-label font-medium text-p-quiet">Guests are kept as visitor contacts so the church can follow up.</p>
        <ErrorText>{error}</ErrorText>
        <Button onClick={add} data-goer-save>Add</Button>
      </div>
    </BottomSheet>
  );
}

function Done({ e, result }: { e: { id: string; name: string; start: string; startTime: string; endTime: string; venue: string }; result: { regs: Registration[]; message: string } }) {
  const navigate = useNavigate();
  const first = result.regs[0];
  const wait = first.status === 'Waitlist';
  return (
    <SuccessScreen
      fill={false}
      tone={wait ? 'navy' : 'lemon'}
      title={wait ? 'You are on the waitlist' : first.status === 'Pending approval' ? 'Registration sent' : 'You are registered'}
      detail={result.message}
      action={
        <div className="mx-auto mt-6 w-full max-w-sm space-y-3" data-reg-done>
          {!wait && <div className="flex justify-center"><QrCode seed={first.regNo} size={180} label={`Check in code for ${first.regNo}`} /></div>}
          <ul className="space-y-2 text-left">
            {result.regs.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 rounded-p-ctl bg-p-card px-4 py-3" data-done-reg={r.regNo}>
                <span className="min-w-0"><span className="block text-p-body font-semibold text-p-navy">{r.name}</span><span className="block text-p-label font-bold tracking-wide text-p-quiet">{r.regNo}</span></span>
                <StatusPill tone={REG_TONE[r.status]}>{REG_WORDS[r.status]}</StatusPill>
              </li>
            ))}
          </ul>
          <Button tone={wait ? 'lemon' : 'navy'} onClick={() => navigate('/mobile/member?tab=events&view=mine')} data-reg-mine>My registrations</Button>
          {!wait && (
            <Button tone="white" icon={CalendarPlus} onClick={() => calendarFile(e.name, e.start, e.startTime, e.endTime, e.venue)} data-reg-calendar>Add to calendar</Button>
          )}
        </div>
      }
    />
  );
}
