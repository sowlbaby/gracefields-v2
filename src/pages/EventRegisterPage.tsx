import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BedDouble, Bus, CalendarDays, CalendarPlus, CheckCircle2, Clock, Landmark, MapPin, Phone, Plus, Share2, Smartphone, Trash2, UserPlus, Users, Utensils, Wallet, X } from 'lucide-react';
import { EventCover, ServicesHeroCard, heroGhostButtonClass } from '../components/services/servicesUi';
import { eventDates } from '../components/services/eventsUi';
import { PayStatusPill, QrCode, RegStatusPill, RegistrationField, fieldError, visibleFields } from '../components/services/registrationUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { EVENT_ROLES, useServices } from '../context/ServicesContext';
import { NewRegistrant, useEventRegs } from '../context/EventRegContext';
import { usePeople } from '../context/PeopleContext';
import { BRANCHES, ChurchEvent, PREFILL_FROM, PayMethod, SVC_TODAY, Scope, eventSetup, fmtDay, fmtTime } from '../data/servicesData';
import { DEMO_OTP, MEMBER_HOUSEHOLD, Registration, balanceOf, holdsPlace, payStatus } from '../data/eventRegData';

type Step = 'landing' | 'identify' | 'people' | 'form' | 'review' | 'pay' | 'done';
interface Person extends NewRegistrant {
  key: string;
  relation?: string;
  editable?: boolean;
}
const MOMO = { number: '055 123 4567', name: 'Gracefields Chapel' };
const BANK = { bank: 'GCB Bank, Adum', account: '1021 3040 5011 22', name: 'Gracefields Chapel Events' };
const digits = (s: string) => s.replace(/\D/g, '');
const box = 'h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[14px] text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39]';
const primary = 'flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] text-[14.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40';
const secondary = 'flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#DDE0E6] bg-white text-[14px] font-bold text-[#1B2A4E]';
const card = 'rounded-[16px] border border-[#DDE0E6] bg-white p-5';
let seq = 0;

/** Why the Register button is not available, if it is not. */
function gate(e: ChurchEvent, regs: Registration[]): { state: 'open' | 'waitlist' | 'closed' | 'soon' | 'none' | 'draft' | 'full'; text: string } {
  const x = eventSetup(e);
  if (e.status === 'Draft') return { state: 'draft', text: 'Not published yet' };
  if (!x.reg.required) return { state: 'none', text: 'No registration needed. Just come.' };
  if (e.end < SVC_TODAY || x.reg.closes < SVC_TODAY || e.status === 'Closed') return { state: 'closed', text: 'Registration has closed' };
  if (x.reg.opens > SVC_TODAY) return { state: 'soon', text: `Registration opens ${fmtDay(x.reg.opens, { weekday: 'short', day: 'numeric', month: 'long' })}` };
  const taken = regs.filter(holdsPlace).length;
  if (taken >= x.reg.capacity) return x.reg.waitlist ? { state: 'waitlist', text: 'Full. Join the waitlist and we will text you if a place opens.' } : { state: 'full', text: 'Full' };
  return { state: 'open', text: `${x.reg.capacity - taken} places left` };
}
function downloadIcs(e: ChurchEvent, regNo: string) {
  const stamp = (d: string, t: string) => `${d.replace(/-/g, '')}T${t.replace(':', '')}00`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gracefields Chapel//Events//EN', 'BEGIN:VEVENT', `UID:${regNo}@gracefields`, `DTSTART;TZID=Africa/Accra:${stamp(e.start, e.startTime)}`, `DTEND;TZID=Africa/Accra:${stamp(e.end, e.endTime)}`, `SUMMARY:${e.name}`, `DESCRIPTION:Registration ${regNo}`, `LOCATION:${e.venue}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${regNo}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function EventRegisterPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { roleId } = useAuthRole();
  const { events } = useServices();
  const { regs, register } = useEventRegs();
  const { people: directory } = usePeople();
  const e = events.find((v) => v.id === id);
  const isMember = roleId === 'member';
  const [step, setStep] = useState<Step>('landing');
  const [signedIn, setSignedIn] = useState<{ name: string; phone: string; personId?: string; household: boolean } | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [method, setMethod] = useState<PayMethod>('Cash');
  const [reference, setReference] = useState('');
  const [result, setResult] = useState<{ regs: Registration[]; message: string } | null>(null);
  const [error, setError] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const eventRegs = useMemo(() => regs.filter((r) => r.eventId === id), [regs, id]);
  const mine = signedIn || isMember ? eventRegs.filter((r) => r.status !== 'Cancelled' && digits(r.phone) === digits(signedIn?.phone ?? PREFILL_FROM.phone)) : [];

  if (!e) {
    return (
      <div className="space-y-6 pb-10">
        <ServicesHeroCard title="Event not found" subtitle="It may have been removed or the link is wrong" />
      </div>
    );
  }
  const x = eventSetup(e);
  const g = gate(e, eventRegs);
  const tickets = x.tickets.filter((t) => !t.until || SVC_TODAY <= t.until);
  const priceOf = (p: Person) => (x.paid ? x.tickets.find((t) => t.id === p.ticketId)?.price ?? 0 : 0);
  const total = people.reduce((n, p) => n + priceOf(p), 0);
  const waiting = g.state === 'waitlist' || x.reg.capacity - eventRegs.filter(holdsPlace).length < people.length;
  const manager = EVENT_ROLES.includes(roleId);

  const newPerson = (p: Partial<Person>): Person => ({ key: `p${seq++}`, name: '', phone: signedIn?.phone ?? '', branch: 'Visitor', gender: 'Female', age: 30, contact: 'New visitor', ticketId: tickets.find((t) => t.name !== 'Child')?.id ?? tickets[0]?.id, answers: {}, ...p });
  const ticketFor = (age: number) => (age < 13 ? tickets.find((t) => t.name === 'Child') : age < 23 ? tickets.find((t) => t.name === 'Student') : undefined)?.id ?? tickets.find((t) => t.name !== 'Child' && t.name !== 'Day pass')?.id ?? tickets[0]?.id;
  const start = () => {
    setError('');
    if (isMember) {
      // Signed in to the app already: the member skips the phone step.
      setSignedIn({ name: PREFILL_FROM.name, phone: PREFILL_FROM.phone, personId: 'p-5', household: true });
      const self = newPerson({ name: PREFILL_FROM.name, phone: PREFILL_FROM.phone, branch: 'Ahodwo (Main)', gender: 'Male', age: 34, personId: 'p-5', contact: 'Member', ticketId: ticketFor(34) });
      // Already registered: start with someone else rather than booking Kofi twice.
      setPeople([mine.some((r) => r.name === PREFILL_FROM.name) ? newPerson({ phone: PREFILL_FROM.phone, age: 0, editable: true }) : self]);
      setStep('people');
    } else setStep('identify');
  };
  const peopleProblem = () => {
    if (!people.length) return 'Add at least one person';
    for (const p of people) {
      if (!p.name.trim()) return 'Each person needs a name';
      if (!p.age || p.age > 110) return `Add ${p.name}'s age`;
      if (x.reg.who === 'Age range' && (p.age < x.reg.ageMin || p.age > x.reg.ageMax)) return `${p.name} is outside the ${x.reg.ageMin} to ${x.reg.ageMax} age range`;
      if (x.reg.who === 'Members only' && p.contact === 'New visitor') return `${p.name}: this event is for members only`;
      if (x.paid && !p.ticketId) return `Choose a ticket for ${p.name}`;
    }
    return '';
  };
  const formErrors = (p: Person) => Object.fromEntries(visibleFields(x.form, p.age, p.answers).map((f) => [f.id, fieldError(f, p.answers[f.id])]).filter(([, v]) => v));
  const submit = () => {
    if (method !== 'Cash' && total > 0 && !waiting && !reference.trim()) return setError(`Add the ${method === 'MoMo' ? 'MoMo transaction ID' : 'bank reference'} so the treasurer can match your payment`);
    const res = register(e.id, people.map(({ key: _k, relation: _r, editable: _e, ...p }) => p), { method: total > 0 ? method : 'Free', reference: reference.trim() || undefined }, people[0].name);
    if (typeof res === 'string') return setError(res);
    setResult(res);
    setStep('done');
  };
  const update = (key: string, patch: Partial<Person>) => setPeople((all) => all.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const back: Partial<Record<Step, Step>> = { identify: 'landing', people: isMember ? 'landing' : 'identify', form: 'people', review: 'form', pay: 'review' };

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard
        title="Register"
        chip={g.state === 'open' ? g.text : undefined}
        subtitle={`${e.name} · ${eventDates(e)}`}
        tooltip="This is the page members and guests open from the event link or the member app."
        actions={manager && <button type="button" onClick={() => navigate(`/services/events/${e.id}`)} className={heroGhostButtonClass}>Event dashboard</button>}
      />
      <div className="mx-auto w-full max-w-[520px] space-y-4">
        {back[step] && (
          <button type="button" onClick={() => { setError(''); setStep(back[step]!); }} className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2B4373]"><ArrowLeft className="h-4 w-4" />Back</button>
        )}
        {step !== 'landing' && step !== 'done' && (
          <ol className="flex gap-1.5" aria-label="Progress">
            {(['identify', 'people', 'form', 'review', 'pay'] as Step[]).filter((s) => !(isMember && s === 'identify') && !(s === 'pay' && (total === 0 || waiting))).map((s, i, all) => (
              <li key={s} className={`h-1.5 flex-1 rounded-full ${all.indexOf(step) >= i ? 'bg-[#A6CE39]' : 'bg-[#DDE0E6]'}`} />
            ))}
          </ol>
        )}

        {step === 'landing' && (
          <>
            <article className="overflow-hidden rounded-[20px] border border-[#DDE0E6] bg-white">
              <EventCover e={e} className="h-40" />
              <div className="space-y-4 p-5">
                <div>
                  <h2 className="text-[22px] font-extrabold leading-tight text-[#1B2A4E]">{e.name}</h2>
                  <p className="mt-2 flex items-center gap-2 text-[13.5px] text-[#363F48]"><CalendarDays className="h-4 w-4 text-[#2B4373]" />{eventDates(e)}</p>
                  <p className="mt-1 flex items-center gap-2 text-[13.5px] text-[#363F48]"><Clock className="h-4 w-4 text-[#2B4373]" />Starts {fmtTime(e.startTime)}{e.end !== e.start ? `, ends ${fmtTime(e.endTime)} on the last day` : ` to ${fmtTime(e.endTime)}`}</p>
                  <p className="mt-1 flex items-center gap-2 text-[13.5px] text-[#363F48]"><MapPin className="h-4 w-4 text-[#2B4373]" />{e.venue}</p>
                </div>
                <p className="text-[14px] leading-relaxed text-[#363F48]">{x.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {x.logistics.accommodation.on && <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] px-3 py-1 text-[12px] font-bold text-[#363F48]"><BedDouble className="h-3.5 w-3.5" />Accommodation</span>}
                  {x.logistics.meals.on && <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] px-3 py-1 text-[12px] font-bold text-[#363F48]"><Utensils className="h-3.5 w-3.5" />{x.logistics.meals.sessions.length} meals</span>}
                  {x.logistics.transport.on && <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] px-3 py-1 text-[12px] font-bold text-[#363F48]"><Bus className="h-3.5 w-3.5" />Transport from {x.logistics.transport.points.length} points</span>}
                  {x.logistics.teams.on && <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] px-3 py-1 text-[12px] font-bold text-[#363F48]"><Users className="h-3.5 w-3.5" />{x.logistics.teams.names.length} teams</span>}
                </div>
                {x.programme.length > 0 && (
                  <div>
                    <p className="mb-1 text-[12px] font-bold uppercase tracking-wide text-[#8A919A]">Highlights</p>
                    <ul className="space-y-1 text-[13px] text-[#363F48]">
                      {x.programme.slice(0, 3).map((p) => <li key={p.id}><span className="font-semibold text-[#1B2A4E]">{p.name}</span>{p.speaker ? ` with ${p.speaker}` : ''} · {fmtDay(p.day, { weekday: 'short' })} {fmtTime(p.start)}</li>)}
                    </ul>
                  </div>
                )}
                {x.reg.required && (
                  <div className="flex flex-wrap gap-1.5">
                    {x.paid ? tickets.map((t) => <span key={t.id} className="rounded-full border border-[#DDE0E6] px-3 py-1 text-[12.5px] font-bold text-[#1B2A4E]">{t.name} GHS {t.price}{t.until ? ` until ${fmtDay(t.until, { day: 'numeric', month: 'short' })}` : ''}</span>) : <span className="rounded-full bg-[#F1F8E0] px-3 py-1 text-[12.5px] font-bold text-[#4A6114]">Free</span>}
                  </div>
                )}
                <p className={`text-[13px] font-bold ${g.state === 'open' ? 'text-[#246E4C]' : g.state === 'waitlist' ? 'text-[#4F45A8]' : 'text-[#5C636B]'}`}>{g.text}</p>
                {(g.state === 'open' || g.state === 'waitlist') && (
                  <button type="button" onClick={start} className={primary}>{g.state === 'waitlist' ? 'Join the waitlist' : mine.length ? 'Register someone else' : 'Register'}</button>
                )}
                {g.state === 'draft' && manager && <p className="rounded-[12px] bg-[#FDF1E1] px-3 py-2 text-[12.5px] font-semibold text-[#945B12]">You are previewing a draft. Members cannot see it yet.</p>}
              </div>
            </article>
            {mine.length > 0 && <MyRegistrations e={e} regs={mine} />}
          </>
        )}

        {step === 'identify' && (
          <Identify
            onMember={(m) => {
              setSignedIn({ ...m, household: m.personId === 'p-5' });
              const dir = directory.find((p) => p.id === m.personId);
              setPeople([newPerson({ name: m.name, phone: m.phone, personId: m.personId, contact: 'Member', branch: (BRANCHES as readonly string[]).includes(dir?.branchName ?? '') ? (dir!.branchName as Scope) : 'Ahodwo (Main)', gender: dir?.gender ?? 'Male', age: dir?.age ?? 34, ticketId: ticketFor(dir?.age ?? 34) })]);
              setStep('people');
            }}
            onGuest={(p) => {
              setSignedIn(null);
              setPeople([newPerson({ ...p, ticketId: ticketFor(p.age) })]);
              setStep('people');
            }}
            membersOnly={x.reg.who === 'Members only'}
          />
        )}

        {step === 'people' && (
          <section className={`${card} space-y-4`} aria-labelledby="who-title">
            <div>
              <h3 id="who-title" className="text-[17px] font-bold text-[#1B2A4E]">Who is coming?</h3>
              <p className="text-[13px] text-[#5C636B]">{x.paid ? 'Choose a ticket for each person.' : 'Add everyone you are registering.'}</p>
            </div>
            <ul className="space-y-3">
              {people.map((p, i) => (
                <li key={p.key} className="rounded-[14px] border border-[#DDE0E6] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#1B2A4E]">{p.name || `Person ${i + 1}`}</p>
                      <p className="text-[12px] text-[#5C636B]">{p.editable ? 'Added by you' : i === 0 ? (p.contact === 'Member' ? 'You · member' : 'You') : p.relation ?? 'Added by you'}{p.age ? ` · ${p.age} yrs` : ''}</p>
                    </div>
                    {people.length > 1 && <button type="button" aria-label={`Remove ${p.name || 'person'}`} onClick={() => setPeople(people.filter((q) => q.key !== p.key))} className="flex h-9 w-9 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>}
                  </div>
                  {p.editable && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <input aria-label="Name" value={p.name} onChange={(ev) => update(p.key, { name: ev.target.value })} placeholder="Full name" className={`${box} col-span-2`} />
                      <select aria-label="Gender" value={p.gender} onChange={(ev) => update(p.key, { gender: ev.target.value as Person['gender'] })} className={box}><option>Female</option><option>Male</option></select>
                      <input aria-label="Age" inputMode="numeric" value={p.age || ''} onChange={(ev) => { const age = Number(digits(ev.target.value)); update(p.key, { age, ticketId: ticketFor(age) }); }} placeholder="Age" className={box} />
                    </div>
                  )}
                  {x.paid && (
                    <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={`Ticket for ${p.name || `person ${i + 1}`}`}>
                      {tickets.map((t) => (
                        <button key={t.id} type="button" role="radio" aria-checked={p.ticketId === t.id} onClick={() => update(p.key, { ticketId: t.id })} className={`min-h-[44px] rounded-[12px] px-3 text-left text-[12.5px] font-bold ${p.ticketId === t.id ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#363F48]'}`}>
                          {t.name}<span className="block text-[12px] font-semibold opacity-80">GHS {t.price}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {x.reg.others && (
              <div className="space-y-2">
                {signedIn?.household && MEMBER_HOUSEHOLD.filter((h) => !people.some((p) => p.name === h.name) && !mine.some((r) => r.name === h.name)).length > 0 && (
                  <>
                    <p className="text-[12px] font-bold uppercase tracking-wide text-[#8A919A]">From your household</p>
                    <div className="flex flex-wrap gap-2">
                      {MEMBER_HOUSEHOLD.filter((h) => !people.some((p) => p.name === h.name) && !mine.some((r) => r.name === h.name)).map((h) => (
                        <button key={h.name} type="button" onClick={() => setPeople([...people, newPerson({ name: h.name, relation: `${h.relation} · ${h.age} yrs`, gender: h.gender, age: h.age, branch: 'Ahodwo (Main)', contact: 'Member', ticketId: ticketFor(h.age) })])} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]">
                          <Plus className="h-4 w-4" />{h.name.split(' ')[0]} <span className="font-semibold text-[#8A919A]">{h.relation}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <button type="button" onClick={() => setPeople([...people, newPerson({ age: 0, editable: true })])} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-dashed border-[#C3CCD9] px-4 text-[13px] font-bold text-[#2B4373]"><UserPlus className="h-4 w-4" />Add another person</button>
              </div>
            )}
            {error && <p role="alert" className="text-[13px] font-semibold text-[#B03A33]">{error}</p>}
            <div className="flex items-center justify-between border-t border-[#EEF1F6] pt-4">
              <span className="text-[13px] text-[#5C636B]">{people.length} {people.length === 1 ? 'person' : 'people'}{x.paid ? ` · GHS ${total}` : ''}</span>
              <button type="button" onClick={() => { const p = peopleProblem(); setError(p); if (!p) { setShowErrors(false); setStep('form'); } }} className="h-12 rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E]">Continue</button>
            </div>
          </section>
        )}

        {step === 'form' && (
          <section className="space-y-4" aria-label="Registration form">
            {people.map((p) => {
              const fields = visibleFields(x.form, p.age, p.answers);
              const errs = showErrors ? formErrors(p) : {};
              return (
                <div key={p.key} className={`${card} space-y-4`}>
                  <div>
                    <p className="text-[15px] font-bold text-[#1B2A4E]">{p.name}</p>
                    {p.contact === 'Member' && <p className="mt-1 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#4A6114]"><CheckCircle2 className="h-4 w-4" />Name, phone, branch, gender and age from the member record</p>}
                  </div>
                  {fields.length === 0 && <p className="text-[13px] text-[#5C636B]">Nothing more to fill in.</p>}
                  {fields.map((f) => <RegistrationField key={f.id} idPrefix={p.key} f={f} value={p.answers[f.id] ?? ''} error={errs[f.id]} onChange={(v) => update(p.key, { answers: { ...p.answers, [f.id]: v } })} />)}
                </div>
              );
            })}
            {showErrors && people.some((p) => Object.keys(formErrors(p)).length) && <p role="alert" className="text-[13px] font-semibold text-[#B03A33]">Some answers are missing</p>}
            <button type="button" onClick={() => { setShowErrors(true); if (people.every((p) => !Object.keys(formErrors(p)).length)) setStep('review'); }} className={primary}>Review</button>
          </section>
        )}

        {step === 'review' && (
          <section className={`${card} space-y-4`} aria-labelledby="rev-title">
            <h3 id="rev-title" className="text-[17px] font-bold text-[#1B2A4E]">Review</h3>
            <ul className="divide-y divide-[#EEF1F6]">
              {people.map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{p.name}</p>
                    <p className="text-[12.5px] text-[#5C636B]">{x.paid ? x.tickets.find((t) => t.id === p.ticketId)?.name : 'Free'} · {p.age} yrs{p.contact === 'New visitor' ? ' · guest' : ''}</p>
                  </div>
                  {x.paid && <span className="text-[14px] font-bold tabular-nums text-[#1B2A4E]">GHS {priceOf(p)}</span>}
                </li>
              ))}
            </ul>
            {x.paid && <p className="flex justify-between border-t border-[#EEF1F6] pt-3 text-[15px] font-extrabold text-[#1B2A4E]"><span>Total</span><span className="tabular-nums">GHS {total}</span></p>}
            {waiting && <p className="rounded-[12px] bg-[#EEEBFA] px-3 py-2.5 text-[13px] font-semibold text-[#4F45A8]">The event is full. You will join the waitlist together and pay only if a place opens.</p>}
            {!waiting && x.reg.approval && <p className="rounded-[12px] bg-[#E8ECF5] px-3 py-2.5 text-[13px] font-semibold text-[#2B4373]">A coordinator approves each registration. You will get an SMS when it is approved.</p>}
            {people.some((p) => p.contact === 'New visitor') && <p className="text-[12.5px] text-[#5C636B]">Guests are saved as visitor contacts so the church can follow up.</p>}
            {error && <p role="alert" className="text-[13px] font-semibold text-[#B03A33]">{error}</p>}
            {total > 0 && !waiting ? <button type="button" onClick={() => setStep('pay')} className={primary}>Continue to payment</button> : <button type="button" onClick={submit} className={primary}>{waiting ? 'Join the waitlist' : 'Confirm registration'}</button>}
          </section>
        )}

        {step === 'pay' && (
          <section className={`${card} space-y-4`} aria-labelledby="pay-title">
            <div>
              <h3 id="pay-title" className="text-[17px] font-bold text-[#1B2A4E]">Payment · GHS {total}</h3>
              <p className="text-[13px] text-[#5C636B]">{x.partial ? `You can pay part now; the balance is due by ${fmtDay(x.reg.closes, { day: 'numeric', month: 'long' })}.` : 'Your place is held until the payment is recorded.'}</p>
            </div>
            <div className="space-y-2" role="radiogroup" aria-label="Payment method">
              {([['Cash', 'Pay at church', 'Pay the coordinator or at the finance desk after service', Wallet], ['MoMo', 'Mobile money', `Send to ${MOMO.number} (${MOMO.name}) and enter the transaction ID`, Smartphone], ['Bank', 'Bank transfer', `${BANK.bank} · ${BANK.account}`, Landmark]] as const)
                .filter(([m]) => x.methods.includes(m))
                .map(([m, title, hint, Icon]) => (
                  <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => { setMethod(m); setError(''); }} className={`flex w-full items-start gap-3 rounded-[14px] p-4 text-left ${method === m ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`}>
                    <Icon className="mt-0.5 h-5 w-5 shrink-0" />
                    <span><span className="block text-[14px] font-bold">{title}</span><span className={`block text-[12.5px] ${method === m ? 'text-white/80' : 'text-[#5C636B]'}`}>{hint}</span></span>
                  </button>
                ))}
              <div className="flex items-center gap-3 rounded-[14px] border border-dashed border-[#DDE0E6] p-4 text-[#8A919A]">
                <Phone className="h-5 w-5" /><span className="text-[13.5px] font-bold">Pay online</span><span className="ml-auto rounded-full bg-[#F2F4F8] px-2 py-0.5 text-[11px] font-bold">Phase 3</span>
              </div>
            </div>
            {method !== 'Cash' && (
              <div>
                <label htmlFor="pay-ref" className="mb-1.5 block text-[13px] font-bold text-[#1B2A4E]">{method === 'MoMo' ? 'MoMo transaction ID' : 'Bank reference'}</label>
                <input id="pay-ref" value={reference} onChange={(ev) => setReference(ev.target.value)} placeholder={method === 'MoMo' ? 'e.g. 54012345678' : 'e.g. FT2612240001'} className={box} />
                <p className="mt-1 text-[12px] text-[#5C636B]">The treasurer matches this and records your payment. You get an SMS receipt.</p>
              </div>
            )}
            {error && <p role="alert" className="text-[13px] font-semibold text-[#B03A33]">{error}</p>}
            <button type="button" onClick={submit} className={primary}>Complete registration</button>
          </section>
        )}

        {step === 'done' && result && <Done e={e} result={result} onAgain={() => { setStep('landing'); setPeople([]); setReference(''); setResult(null); }} />}
      </div>
    </div>
  );
}

function Identify({ onMember, onGuest, membersOnly }: { onMember: (m: { name: string; phone: string; personId?: string }) => void; onGuest: (p: Omit<Person, 'key' | 'answers'>) => void; membersOnly: boolean }) {
  const { people } = usePeople();
  const [mode, setMode] = useState<'choose' | 'phone' | 'otp' | 'guest'>('choose');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [guest, setGuest] = useState({ name: '', phone: '', gender: 'Female' as 'Male' | 'Female', age: '' });
  const [dupe, setDupe] = useState<{ id: string; name: string; branch: string } | null | undefined>(undefined);
  const [error, setError] = useState('');
  const findByPhone = (ph: string) => (digits(ph) === digits(PREFILL_FROM.phone) ? { id: 'p-5', fullName: PREFILL_FROM.name } : people.find((p) => p.phone && digits(p.phone) === digits(ph)));
  const verify = () => {
    if (code !== DEMO_OTP) return setError('That code is not right. Try again.');
    const p = findByPhone(phone);
    if (!p) return setError('No member record has this number. Continue as a guest instead.');
    onMember({ name: p.fullName, phone, personId: p.id });
  };
  const checkGuest = () => {
    if (!guest.name.trim() || digits(guest.phone).length < 9 || !Number(guest.age)) return setError('Add your name, phone and age');
    setError('');
    // F7 duplicate check: match on phone first, then exact name.
    const byPhone = findByPhone(guest.phone);
    const byName = people.find((p) => p.fullName.toLowerCase() === guest.name.trim().toLowerCase());
    const hit = byPhone ?? byName;
    setDupe(hit ? { id: hit.id, name: hit.fullName, branch: 'branchName' in hit ? hit.branchName : 'Ahodwo (Main)' } : null);
  };
  const asGuest = (linked?: { id: string; name: string; branch: string }) => onGuest({ name: linked?.name ?? guest.name.trim(), phone: guest.phone, gender: guest.gender, age: Number(guest.age), branch: linked && (BRANCHES as readonly string[]).includes(linked.branch) ? (linked.branch as Scope) : 'Visitor', personId: linked?.id, contact: linked ? 'Linked' : 'New visitor' });
  return (
    <section className={`${card} space-y-4`} aria-labelledby="id-title">
      <h3 id="id-title" className="text-[17px] font-bold text-[#1B2A4E]">{mode === 'guest' ? 'Your details' : 'Sign in to register'}</h3>
      {mode === 'choose' && (
        <>
          <button type="button" onClick={() => setMode('phone')} className={primary}><Smartphone className="h-5 w-5" />Sign in with my phone</button>
          <p className="text-center text-[12.5px] text-[#5C636B]">Members are filled in automatically.</p>
          {!membersOnly ? <button type="button" onClick={() => setMode('guest')} className={secondary}>Continue as a guest</button> : <p className="text-center text-[12.5px] font-semibold text-[#945B12]">This event is for members only.</p>}
        </>
      )}
      {mode === 'phone' && (
        <>
          <label htmlFor="id-phone" className="block text-[13px] font-bold text-[#1B2A4E]">Phone number</label>
          <input id="id-phone" inputMode="tel" value={phone} onChange={(ev) => setPhone(ev.target.value)} placeholder="024 000 0000" className={box} autoFocus />
          {error && <p role="alert" className="text-[13px] font-semibold text-[#B03A33]">{error}</p>}
          <button type="button" disabled={digits(phone).length < 9} onClick={() => { setError(''); setMode('otp'); }} className={primary}>Send code</button>
        </>
      )}
      {mode === 'otp' && (
        <>
          <p className="text-[13px] text-[#5C636B]">We sent a 6 digit code to {phone}. <span className="font-semibold">Demo code: {DEMO_OTP}</span></p>
          <input aria-label="Code" inputMode="numeric" maxLength={6} value={code} onChange={(ev) => setCode(digits(ev.target.value))} className={`${box} text-center text-[22px] font-bold tracking-[0.4em]`} autoFocus />
          {error && <p role="alert" className="text-[13px] font-semibold text-[#B03A33]">{error}</p>}
          <button type="button" disabled={code.length < 6} onClick={verify} className={primary}>Verify</button>
          <div className="flex justify-between text-[12.5px] font-bold text-[#2B4373]">
            <button type="button" onClick={() => { setMode('phone'); setCode(''); setError(''); }}>Change number</button>
            {!membersOnly && <button type="button" onClick={() => { setMode('guest'); setGuest({ ...guest, phone }); setError(''); }}>Continue as a guest</button>}
          </div>
        </>
      )}
      {mode === 'guest' && dupe === undefined && (
        <>
          <input aria-label="Full name" value={guest.name} onChange={(ev) => setGuest({ ...guest, name: ev.target.value })} placeholder="Full name" className={box} />
          <input aria-label="Phone" inputMode="tel" value={guest.phone} onChange={(ev) => setGuest({ ...guest, phone: ev.target.value })} placeholder="Phone" className={box} />
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Gender" value={guest.gender} onChange={(ev) => setGuest({ ...guest, gender: ev.target.value as 'Male' | 'Female' })} className={box}><option>Female</option><option>Male</option></select>
            <input aria-label="Age" inputMode="numeric" value={guest.age} onChange={(ev) => setGuest({ ...guest, age: digits(ev.target.value) })} placeholder="Age" className={box} />
          </div>
          {error && <p role="alert" className="text-[13px] font-semibold text-[#B03A33]">{error}</p>}
          <button type="button" onClick={checkGuest} className={primary}>Continue</button>
        </>
      )}
      {mode === 'guest' && dupe && (
        <div className="space-y-3">
          <p className="rounded-[12px] bg-[#E8ECF5] px-3 py-3 text-[13.5px] text-[#1B2A4E]">We found <span className="font-bold">{dupe.name}</span> ({dupe.branch}) with these details. Is this you?</p>
          <button type="button" onClick={() => asGuest(dupe)} className={primary}>Yes, that is me</button>
          <button type="button" onClick={() => asGuest()} className={secondary}>No, I am someone else</button>
        </div>
      )}
      {mode === 'guest' && dupe === null && (
        <div className="space-y-3">
          <p className="rounded-[12px] bg-[#F7F8FB] px-3 py-3 text-[13.5px] text-[#363F48]">Welcome! We will save you as a visitor contact so we can keep in touch.</p>
          <button type="button" onClick={() => asGuest()} className={primary}>Continue</button>
        </div>
      )}
      {mode !== 'choose' && dupe === undefined && <button type="button" onClick={() => { setMode('choose'); setError(''); }} className="w-full text-center text-[12.5px] font-bold text-[#2B4373]">Other ways to register</button>}
    </section>
  );
}

function MyRegistrations({ e, regs }: { e: ChurchEvent; regs: Registration[] }) {
  return (
    <section className={`${card} space-y-3`} aria-labelledby="mine-title">
      <h3 id="mine-title" className="text-[16px] font-bold text-[#1B2A4E]">Your registrations</h3>
      <ul className="divide-y divide-[#EEF1F6]">
        {regs.map((r) => (
          <li key={r.id} className="space-y-1.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14px] font-bold text-[#1B2A4E]">{r.name} <span className="font-semibold text-[#8A919A]">{r.regNo}</span></p>
              <RegStatusPill status={r.status} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#5C636B]">
              <PayStatusPill status={payStatus(r)} />
              {balanceOf(r) > 0 && <span>Balance GHS {balanceOf(r)}{r.promoteDeadline ? `, due by ${fmtDay(r.promoteDeadline, { day: 'numeric', month: 'short' })}` : ''}</span>}
              {r.claimedRef && <span>Reference {r.claimedRef.reference} waiting to be matched</span>}
              {r.status === 'Waitlist' && <span>Number {r.waitPos} on the waitlist</span>}
              {r.team && <span>Team {r.team}</span>}
              {r.room && <span>{r.room}</span>}
            </div>
          </li>
        ))}
      </ul>
      {regs.some((r) => balanceOf(r) > 0 && r.status !== 'Waitlist') && <p className="text-[12.5px] text-[#5C636B]">Pay at church, by MoMo to {MOMO.number} or by bank to {BANK.account}, using the registration number as reference.</p>}
      <div className="flex justify-center"><QrCode seed={regs[0].regNo} size={140} label={`Check in code for ${regs[0].regNo}`} /></div>
      <p className="text-center text-[12px] text-[#5C636B]">Show this at the {e.name} check in desk.</p>
    </section>
  );
}

function Done({ e, result, onAgain }: { e: ChurchEvent; result: { regs: Registration[]; message: string }; onAgain: () => void }) {
  const first = result.regs[0];
  const wait = first.status === 'Waitlist';
  const share = `I just registered for ${e.name} (${eventDates(e)}). Join me!`;
  return (
    <section className={`${card} space-y-4 text-center`} aria-labelledby="done-title">
      <CheckCircle2 className="mx-auto h-12 w-12 text-[#A6CE39]" />
      <div>
        <h3 id="done-title" className="text-[19px] font-extrabold text-[#1B2A4E]">{result.message}</h3>
        <p className="mt-1 text-[13px] text-[#5C636B]">We sent an SMS to {first.phone} with {result.regs.length > 1 ? 'the registration numbers' : 'your registration number'}.</p>
      </div>
      <ul className="space-y-2 text-left">
        {result.regs.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#F7F8FB] px-4 py-3">
            <span><span className="block text-[14px] font-bold text-[#1B2A4E]">{r.name}</span><span className="block text-[13px] font-extrabold tracking-wide text-[#2B4373]">{r.regNo}</span></span>
            <RegStatusPill status={r.status} />
          </li>
        ))}
      </ul>
      {!wait && (
        <div className="flex flex-col items-center gap-2">
          <QrCode seed={first.regNo} label={`Check in code for ${first.regNo}`} />
          <p className="text-[12px] text-[#5C636B]">Show this QR at the check in desk.</p>
        </div>
      )}
      {first.claimedRef && <p className="rounded-[12px] bg-[#FDF1E1] px-3 py-2.5 text-[12.5px] font-semibold text-[#945B12]">Payment reference {first.claimedRef.reference} received. Your status changes to Paid when the treasurer records it.</p>}
      {first.status === 'Pending payment' && !first.claimedRef && <p className="rounded-[12px] bg-[#FDF1E1] px-3 py-2.5 text-[12.5px] font-semibold text-[#945B12]">Pay GHS {result.regs.reduce((n, r) => n + r.amount, 0)} at church before {fmtDay(eventSetup(e).reg.closes, { day: 'numeric', month: 'long' })} to keep your place.</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => downloadIcs(e, first.regNo)} className={secondary}><CalendarPlus className="h-4 w-4" />Add to calendar</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer" className={secondary}><Share2 className="h-4 w-4" />Share</a>
      </div>
      <button type="button" onClick={onAgain} className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2B4373]"><X className="h-4 w-4" />Done</button>
    </section>
  );
}
