import { FormEvent, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Award, ChevronRight, ListChecks, MapPin, QrCode as QrIcon, Users } from 'lucide-react';
import { useServices } from '../../context/ServicesContext';
import { useEventRegs } from '../../context/EventRegContext';
import { useFinance } from '../../context/FinanceContext';
import { ChurchEvent, SVC_TODAY, fmtDay } from '../../data/servicesData';
import { EVENT_BANK, EVENT_MOMO, Registration, balanceOf, paidOf, payStatus, regGate } from '../../data/eventRegData';
import { eventDates } from '../../components/services/eventsUi';
import { QrCode } from '../../components/services/registrationUi';
import { printLetter } from '../../components/finance/exportUtils';
import { REG_TONE, REG_WORDS, canSee, memberEvents, myRegs, priceLine, whatToBring } from '../../member/events';
import { useMemberAccount } from '../../member/useMemberApp';
import { BottomSheet, Button, DateBlock, EmptyState, Illustration, StatusPill } from '../../components/pwa';
import { CheckCard, ErrorText, Note, Secondary, TextButton, card, field, label, segBox, segBtn } from '../../components/member/memberUi';

/** The pill on an event card: am I going, and can I still register. */
function cardPill(e: ChurchEvent, regs: Registration[], going: boolean) {
  if (going) return <StatusPill tone="ok">You are going</StatusPill>;
  const g = regGate(e, regs);
  if (g.state === 'open') return <StatusPill tone="ok">{g.text}</StatusPill>;
  if (g.state === 'waitlist') return <StatusPill tone="info">Full · waitlist open</StatusPill>;
  if (g.state === 'soon') return <StatusPill tone="info">{g.text.replace('Registration opens', 'Opens')}</StatusPill>;
  if (g.state === 'none') return <StatusPill tone="info">Just come</StatusPill>;
  return <StatusPill tone="stop">{g.state === 'full' ? 'Full' : 'Closed'}</StatusPill>;
}

/** E2 list (T3) and E3 My registrations, with E5 feedback and certificates after an event. */
export function EventsTab() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'mine' ? 'mine' : 'all';
  const a = useMemberAccount();
  const { events } = useServices();
  const { regs } = useEventRegs();
  const mine = myRegs(regs, a);
  const list = memberEvents(events, a);

  return (
    <div className="mx-auto max-w-xl space-y-5" data-member-events>
      <div role="tablist" aria-label="Events" className={segBox}>
        {(['all', 'mine'] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setParams(v === 'all' ? { tab: 'events' } : { tab: 'events', view: 'mine' })} className={segBtn(view === v)} data-events-view={v}>
            {v === 'all' ? 'Events' : 'My registrations'}
          </button>
        ))}
      </div>

      {view === 'all' ? (
        <>
          <div className="flex items-end justify-between gap-3 overflow-hidden rounded-p-card bg-p-soft-amber px-4 pt-4">
            <div className="pb-4">
              <p className="text-p-title font-bold text-p-navy">Coming events</p>
              <p className="text-p-label font-medium text-p-quiet">Camps, conventions and outreaches</p>
            </div>
            <Illustration name="camp" large className="h-[84px] w-auto max-w-[40%]" />
          </div>
          {list.length ? (
            <ul className="space-y-3">
              {list.map((e) => {
                const evRegs = regs.filter((r) => r.eventId === e.id);
                const going = mine.some((r) => r.eventId === e.id && r.status !== 'Cancelled');
                return (
                  <li key={e.id}>
                    <button type="button" onClick={() => navigate(`/mobile/member?tab=event&id=${e.id}`)} className={`${card} p-press flex w-full items-start gap-3 p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy`} data-event-card={e.id}>
                      <DateBlock iso={e.start} tone="amber" />
                      <span className="min-w-0 flex-1 space-y-1">
                        <span className="block text-p-lead font-semibold text-p-navy">{e.name}</span>
                        <span className="flex items-start gap-1.5 text-p-label font-medium text-p-quiet"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{e.venue}</span>
                        <span className="block text-p-body font-semibold text-p-text" data-event-price>{priceLine(e)}</span>
                        <span className="block pt-1">{cardPill(e, evRegs, going)}</span>
                      </span>
                      <ChevronRight className="mt-4 h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState art="calendar" title="No events coming up" detail="New camps and conventions show here when they open." />
          )}
        </>
      ) : (
        <MyRegistrations regs={mine} events={events.filter((e) => canSee(e, a) || mine.some((r) => r.eventId === e.id))} />
      )}
    </div>
  );
}

/** E3: per event, each person's code, status, balance, room and team. Change, cancel and refund status. */
function MyRegistrations({ regs, events }: { regs: Registration[]; events: ChurchEvent[] }) {
  const navigate = useNavigate();
  const upcoming = events.filter((e) => e.end >= SVC_TODAY && regs.some((r) => r.eventId === e.id));
  const past = events.filter((e) => e.end < SVC_TODAY && regs.some((r) => r.eventId === e.id && r.checkedIn));
  const [code, setCode] = useState<Registration | null>(null);
  const [changing, setChanging] = useState<Registration | null>(null);
  const [note, setNote] = useState('');

  if (!upcoming.length && !past.length)
    return <EmptyState art="camp" title="No registrations yet" detail="When you register for an event, your code and details show here." action={<Button onClick={() => navigate('/mobile/member?tab=events')}>See events</Button>} />;
  return (
    <div className="space-y-5" data-my-registrations>
      {note && <Note>{note}</Note>}
      {upcoming.map((e) => {
        const rs = regs.filter((r) => r.eventId === e.id);
        const owed = rs.filter((r) => r.status !== 'Cancelled' && r.status !== 'Waitlist').reduce((n, r) => n + balanceOf(r), 0);
        return (
          <section key={e.id} className={`${card} overflow-hidden`} aria-label={e.name} data-my-event={e.id}>
            <div className="flex items-center gap-3 border-b border-p-line p-4">
              <DateBlock iso={e.start} tone="amber" />
              <div className="min-w-0 flex-1">
                <p className="text-p-lead font-semibold text-p-navy">{e.name}</p>
                <p className="text-p-label font-medium text-p-quiet">{eventDates(e)} · {e.venue}</p>
              </div>
            </div>
            <ul className="divide-y divide-p-line">
              {rs.map((r) => {
                const refund = r.status === 'Cancelled' ? refundLine(r) : '';
                return (
                  <li key={r.id} className="space-y-2 p-4" data-my-reg={r.regNo}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-p-body font-semibold text-p-navy">{r.name} <span className="font-medium text-p-quiet">{r.regNo}</span></p>
                      <StatusPill tone={REG_TONE[r.status]}>{REG_WORDS[r.status]}</StatusPill>
                    </div>
                    <p className="text-p-label font-medium text-p-quiet" data-my-reg-detail>
                      {[r.status === 'Cancelled' ? '' : balanceOf(r) > 0 && r.status !== 'Waitlist' ? `Balance GHS ${balanceOf(r)}` : payStatus(r) === 'Free' ? 'Free' : payStatus(r), r.status === 'Waitlist' && r.waitPos ? `Number ${r.waitPos} on the waitlist` : '', r.team ? `Team ${r.team}` : '', r.room ?? ''].filter(Boolean).join(' · ')}
                    </p>
                    {refund && <p className="text-p-label font-semibold text-p-navy" data-my-refund>{refund}</p>}
                    {r.status !== 'Cancelled' && (
                      <div className="flex flex-wrap gap-2">
                        {r.status !== 'Waitlist' && (
                          <button type="button" onClick={() => setCode(r)} className="p-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-p-navy px-4 text-p-body font-bold text-p-on-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-my-code={r.regNo}>
                            <QrIcon className="h-5 w-5" aria-hidden="true" />Show code
                          </button>
                        )}
                        <button type="button" onClick={() => setChanging(r)} className="p-press inline-flex min-h-11 items-center rounded-full border border-p-line px-4 text-p-body font-bold text-p-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-my-change={r.regNo}>
                          Change or cancel
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="space-y-3 border-t border-p-line bg-p-page/60 p-4">
              {owed > 0 && (
                <p className="text-p-body text-p-text" data-my-pay>
                  <span className="font-bold text-p-navy">GHS {owed} still to pay.</span> Pay at church, by MoMo to {EVENT_MOMO.number} or by bank to {EVENT_BANK.account}. Use the registration number as the reference.
                </p>
              )}
              <div>
                <p className="mb-1 flex items-center gap-2 text-p-body font-bold text-p-navy"><ListChecks className="h-5 w-5" aria-hidden="true" />What to bring</p>
                <ul className="list-disc space-y-0.5 pl-9 text-p-body text-p-text" data-my-bring>
                  {whatToBring(e).map((w) => <li key={w}>{w}</li>)}
                </ul>
              </div>
              <TextButton className="-ml-3" onClick={() => navigate(`/mobile/member?tab=event&id=${e.id}`)} data-my-programme>Programme and details</TextButton>
            </div>
          </section>
        );
      })}

      {past.length > 0 && (
        <section className="space-y-3" aria-label="After the event">
          <h2 className="text-p-title font-bold text-p-navy">After the event</h2>
          {past.map((e) => <AfterEvent key={e.id} e={e} regs={regs.filter((r) => r.eventId === e.id && r.checkedIn)} />)}
        </section>
      )}

      {code && (
        <BottomSheet open title={code.name} onClose={() => setCode(null)}>
          <div className="flex flex-col items-center gap-3 pb-2 text-center" data-code-sheet>
            <QrCode seed={code.regNo} size={220} label={`Check in code for ${code.regNo}`} />
            <p className="text-p-title font-bold tracking-wide text-p-navy">{code.regNo}</p>
            <p className="text-p-body text-p-quiet">Show this at the check in desk. It works without internet.</p>
          </div>
        </BottomSheet>
      )}
      {changing && <ChangeSheet r={changing} onClose={() => setChanging(null)} onDone={(m) => { setChanging(null); setNote(m); }} />}
    </div>
  );
}

/** Refund status from the registration's history: the event team sends refunds to Finance. */
function refundLine(r: Registration) {
  const h = [...r.history].reverse().find((x) => x.action.startsWith('Cancelled'));
  if (!h) return '';
  return /refund/.test(h.action) ? 'Refund sent to the Treasurer. You will get an SMS when it is paid.' : paidOf(r) > 0 ? 'No refund asked.' : '';
}

function ChangeSheet({ r, onClose, onDone }: { r: Registration; onClose: () => void; onDone: (msg: string) => void }) {
  const a = useMemberAccount();
  const { addNote, cancel } = useEventRegs();
  const [mode, setMode] = useState<'change' | 'cancel'>('change');
  const [text, setText] = useState('');
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState(true);
  const [error, setError] = useState('');
  const paid = paidOf(r);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'change') {
      if (!text.trim()) return setError('Tell the event team what to change.');
      addNote(r.id, `Change asked by ${a.fullName}: ${text.trim()}`, a.fullName);
      return onDone('Sent to the event team. They will text you.');
    }
    if (!reason) return setError('Choose a reason.');
    const res = cancel(r.id, reason, refund && paid > 0, a.fullName);
    onDone(res.includes('refund') ? `${r.name} cancelled. The refund was sent to the Treasurer.` : `${r.name} cancelled.`);
  };
  return (
    <BottomSheet open title={`${r.name} · ${r.regNo}`} onClose={onClose}>
      <form onSubmit={send} className="space-y-4" noValidate data-change-sheet>
        <div role="tablist" aria-label="Change or cancel" className={segBox}>
          {(['change', 'cancel'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(''); }} className={segBtn(mode === m)} data-change-mode={m}>{m === 'change' ? 'Change' : 'Cancel'}</button>
          ))}
        </div>
        {mode === 'change' ? (
          <div>
            <label htmlFor="ch-text" className={label}>What should change?</label>
            <textarea id="ch-text" rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} className={`${field} py-3`} placeholder="For example: T shirt size M, not S" />
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="ch-reason" className={label}>Why are you cancelling?</label>
              <select id="ch-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={field}>
                <option value="">Choose</option>
                {['Cannot travel', 'Ill', 'Work or school', 'Family matter', 'Other'].map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
            {paid > 0 && <CheckCard checked={refund} onChange={setRefund} detail={`GHS ${paid} paid. The Treasurer refunds it.`} data-change-refund="">Ask for a refund</CheckCard>}
            <p className="text-p-label font-medium text-p-quiet">Your place goes to the next person on the waitlist.</p>
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" tone={mode === 'cancel' ? 'navy' : 'lemon'} data-change-send>{mode === 'change' ? 'Send to the event team' : 'Cancel registration'}</Button>
      </form>
    </BottomSheet>
  );
}

const RATINGS = ['Very good', 'Good', 'Could be better'];

/** E5: short feedback, kept with the registration for the event team, and the certificate. */
function AfterEvent({ e, regs }: { e: ChurchEvent; regs: Registration[] }) {
  const a = useMemberAccount();
  const { addNote } = useEventRegs();
  const { receipts } = useFinance();
  const me = regs[0];
  const given = me.notes.some((n) => n.text.startsWith('Feedback:'));
  const [rating, setRating] = useState('');
  const [words, setWords] = useState('');
  const [error, setError] = useState('');
  const send = (ev: FormEvent) => {
    ev.preventDefault();
    if (!rating) return setError('Choose one.');
    addNote(me.id, `Feedback: ${rating}${words.trim() ? `. ${words.trim()}` : ''}`, a.fullName);
  };
  const certificate = () =>
    printLetter({ church: receipts.header, title: 'Certificate of attendance', to: me.name, reference: me.regNo, lines: [`attended ${e.name}, ${eventDates(e)}, at ${e.venue}.`] });
  return (
    <div className={`${card} space-y-4 p-4`} data-after-event={e.id}>
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-amber text-p-navy"><Users className="h-6 w-6" aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className="text-p-lead font-semibold text-p-navy">{e.name}</p>
          <p className="text-p-label font-medium text-p-quiet">You checked in on {fmtDay(me.checkedIn!.slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short' })}</p>
        </div>
      </div>
      {given ? (
        <Note>Thank you. The event team has your feedback.</Note>
      ) : (
        <form onSubmit={send} className="space-y-3" noValidate data-feedback>
          <p className="text-p-body font-bold text-p-navy">How was it?</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="How was it?">
            {RATINGS.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={rating === r} onClick={() => { setRating(r); setError(''); }} className={`p-press min-h-12 rounded-p-ctl px-2 text-p-label font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${rating === r ? 'bg-p-navy text-p-on-navy' : 'border border-p-line bg-p-card text-p-navy'}`} data-rating={r}>{r}</button>
            ))}
          </div>
          <label htmlFor={`fb-${e.id}`} className="sr-only">Anything to add?</label>
          <input id={`fb-${e.id}`} value={words} maxLength={200} onChange={(x) => setWords(x.target.value)} className={field} placeholder="Anything to add? (optional)" />
          <ErrorText>{error}</ErrorText>
          <Secondary type="submit" data-feedback-send>Send feedback</Secondary>
        </form>
      )}
      <Secondary onClick={certificate} data-certificate><Award className="h-5 w-5" aria-hidden="true" />Certificate</Secondary>
    </div>
  );
}
