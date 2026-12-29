import { ReactNode, createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useServices } from './ServicesContext';
import { useFinance } from './FinanceContext';
import { ChurchEvent, PayMethod, SVC_TODAY, Scope, addDays, eventSetup } from '../data/servicesData';
import { Registration, SmsLog, balanceOf, holdsPlace, paidOf, regNoFor, regPrefix } from '../data/eventRegData';
import { LedgerId } from '../data/financeData';
import { useSettingValue } from '../settings/useProcessRules';

/** One person in a booking, from the registration page. */
export interface NewRegistrant {
  name: string;
  phone: string;
  branch: Scope | 'Visitor';
  gender: 'Male' | 'Female';
  age: number;
  personId?: string;
  contact: Registration['contact'];
  ticketId?: string;
  answers: Record<string, string>;
}
export interface BookingResult {
  regs: Registration[];
  message: string;
}

interface EventRegValue {
  regs: Registration[];
  sms: SmsLog[];
  /** F7: places, waitlist or error. `pay` is what the registrant chose on the payment step. */
  /** `bookedBy` and `bookerId`: the member app passes the signed in person, who may be booking only for their children. */
  register: (eventId: string, people: NewRegistrant[], pay: { method: PayMethod | 'Free'; reference?: string }, by: string, bookedBy?: string, bookerId?: string) => BookingResult | string;
  /** F8: records a payment, posts income to the ledger tagged with the event, issues a receipt. */
  recordPayment: (regId: string, amount: number, method: PayMethod, reference: string | undefined, by: string) => string;
  waive: (regId: string, reason: string, by: string) => void;
  decide: (regIds: string[], approve: boolean, by: string) => number;
  assign: (regIds: string[], patch: { team?: string; room?: string }, by: string) => number;
  /** Cancels; with refund, each payment goes to Finance as a reversal request. Promotes from the waitlist (F9). */
  cancel: (regId: string, reason: string, refund: boolean, by: string) => string;
  promote: (regId: string, by: string) => string;
  addNote: (regId: string, text: string, by: string) => void;
  /** Event desk: marks the person in. */
  checkIn: (regId: string, by: string) => void;
  sendSms: (eventId: string, regIds: string[], audience: string, text: string, by: string) => number;
}

const EventRegContext = createContext<EventRegValue | null>(null);
const now = () => new Date().toISOString();
const ledgerFor = (scope: Scope): LedgerId => (scope === 'Church wide' ? 'hq' : scope === 'Ahodwo (Main)' ? 'ahodwo' : (`branch-${scope.replace('Branch ', '')}` as LedgerId));

export function EventRegProvider({ children }: { children: ReactNode }) {
  const { regs, setRegs, events } = useServices();
  const { addEntry, reverseEntry } = useFinance();
  // Read through a ref so the memoised actions always use the current setting.
  const waitlistDays = useRef(0);
  waitlistDays.current = useSettingValue<number>('events.waitlistDays');
  const [sms, setSms] = useState<SmsLog[]>([]);
  const live = useRef({ regs, events });
  live.current = { regs, events };
  const receiptSeq = useRef(5000);

  const eventOf = (id: string) => live.current.events.find((e) => e.id === id) as ChurchEvent;
  const text = (r: Registration, tpl: string, e: ChurchEvent) =>
    tpl.replaceAll('{first_name}', r.name.split(' ')[0]).replaceAll('{event}', e.name).replaceAll('{reg_no}', r.regNo).replaceAll('{balance}', String(balanceOf(r))).replaceAll('{room}', r.room ?? 'not yet allocated').replaceAll('{team}', r.team ?? 'not yet allocated').replaceAll('{qr_link}', `gfc.ink/${r.regNo}`);
  const logSms = (eventId: string, audience: string, recipients: number, body: string, by: string) =>
    setSms((all) => [{ id: `sms-${Date.now()}-${all.length}`, at: now(), eventId, audience, recipients, text: body, by }, ...all]);
  const patch = (ids: string[], fn: (r: Registration) => Registration) => {
    const set = new Set(ids);
    setRegs((all) => all.map((r) => (set.has(r.id) ? fn(r) : r)));
  };
  /** Status once money or approval changes. */
  const settle = (r: Registration, e: ChurchEvent): Registration['status'] => {
    if (r.status === 'Cancelled' || r.status === 'Waitlist') return r.status;
    if (r.approval === 'Pending') return 'Pending approval';
    const x = eventSetup(e);
    if (balanceOf(r) === 0 || (x.partial && paidOf(r) > 0)) return 'Confirmed';
    return 'Pending payment';
  };

  const register = useCallback<EventRegValue['register']>((eventId, people, pay, by, booker, bookerId) => {
    const e = eventOf(eventId);
    if (!e) return 'Event not found';
    const x = eventSetup(e);
    const all = live.current.regs.filter((r) => r.eventId === eventId);
    const taken = all.filter(holdsPlace).length;
    const free = x.reg.capacity - taken;
    if (free < people.length && !x.reg.waitlist) return free <= 0 ? 'The event is full' : `Only ${free} place${free === 1 ? '' : 's'} left`;
    // Everyone in a booking waits together, so families are not split.
    const wait = free < people.length;
    const nextWait = Math.max(0, ...all.map((r) => r.waitPos ?? 0)) + 1;
    const at = now();
    let n = Math.max(0, ...all.map((r) => Number(r.regNo.slice(-4)) || 0));
    const made: Registration[] = people.map((p, i) => {
      const ticket = x.tickets.find((t) => t.id === p.ticketId);
      const early = ticket?.until && SVC_TODAY > ticket.until ? undefined : ticket;
      const amount = x.paid ? early?.price ?? ticket?.price ?? 0 : 0;
      const approval = x.reg.approval ? ('Pending' as const) : ('Not needed' as const);
      const r: Registration = {
        id: `${eventId}-n${Date.now().toString(36)}${i}`,
        regNo: regNoFor(eventId, ++n),
        eventId,
        name: p.name,
        phone: p.phone,
        branch: p.branch,
        gender: p.gender,
        age: p.age,
        personId: p.personId,
        contact: p.contact,
        ticketId: p.ticketId,
        amount,
        payments: [],
        claimedRef: amount && pay.method !== 'Free' && pay.method !== 'Cash' && pay.reference ? { method: pay.method, reference: pay.reference } : undefined,
        status: 'Pending payment',
        approval,
        answers: p.answers,
        notes: [],
        history: [{ at, by, action: wait ? `Joined the waitlist at position ${nextWait + i}` : i === 0 && people.length > 1 ? `Registered with ${people.length - 1} other${people.length > 2 ? 's' : ''}` : i > 0 ? `Registered by ${people[0].name}` : 'Registered' }],
        registeredAt: at,
        bookedBy: booker ? (p.name === booker ? undefined : booker) : i > 0 ? people[0].name : undefined,
        bookedById: bookerId && p.personId !== bookerId ? bookerId : undefined,
        waitPos: wait ? nextWait + i : undefined,
      };
      return { ...r, status: wait ? 'Waitlist' : settle(r, e) };
    });
    setRegs((list) => [...list, ...made]);
    const first = made[0];
    logSms(eventId, wait ? 'Waitlist confirmation' : 'Registration confirmation', made.length, wait ? `Hi ${first.name.split(' ')[0]}, you are number ${first.waitPos} on the waitlist for ${e.name}. We will text you if a place opens.` : text(first, x.comms.confirmation, e), by);
    const status = first.status;
    return {
      regs: made,
      message: wait ? `Added to the waitlist at position ${first.waitPos}` : status === 'Confirmed' ? 'You are registered' : status === 'Pending approval' ? 'Registered. A coordinator will approve your place.' : 'Registered. Your place is held until payment is recorded.',
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const recordPayment = useCallback<EventRegValue['recordPayment']>((regId, amount, method, reference, by) => {
    const r = live.current.regs.find((x) => x.id === regId);
    if (!r) return 'Registration not found';
    if (amount <= 0) return 'Enter an amount';
    if (amount > balanceOf(r)) return `The balance is GHS ${balanceOf(r)}`;
    if (method !== 'Cash' && !reference?.trim()) return 'Add the MoMo or bank reference';
    const e = eventOf(r.eventId);
    const x = eventSetup(e);
    const entry = addEntry({
      ledgerId: ledgerFor(e.scope),
      type: 'Income',
      date: SVC_TODAY,
      // Event income maps to the nearest ledger category until Treasury confirms one for events.
      category: x.incomeCategory === 'Missions' ? 'Missions/outreaches/crusades' : 'Sundry income',
      method: method === 'Bank' ? 'Bank transfer' : method === 'Payment link' ? 'Payment link' : method,
      // Finance holds amounts in pesewas; registrations are in whole cedis.
      amount: Math.round(amount * 100),
      giverId: r.personId,
      giverName: r.name,
      service: e.name,
      description: `${e.name} · ${r.regNo} · ${x.incomeCategory}`,
      reference: reference?.trim() || undefined,
      source: 'Manual',
      recordedBy: by,
    });
    const receipt = `RCP-${regPrefix(e.id)}-${++receiptSeq.current}`;
    patch([regId], (v) => {
      const next: Registration = { ...v, claimedRef: undefined, payments: [...v.payments, { id: `${v.id}-p${v.payments.length + 1}`, at: now(), amount, method, reference: reference?.trim() || undefined, receipt, by, entryId: entry.id }], history: [...v.history, { at: now(), by, action: `Payment GHS ${amount} by ${method} recorded · ${receipt}` }] };
      return { ...next, status: settle(next, e) };
    });
    logSms(e.id, 'Payment receipt', 1, `Hi ${r.name.split(' ')[0]}, we received GHS ${amount} for ${e.name}. Receipt ${receipt}. Balance GHS ${balanceOf(r) - amount}.`, by);
    return '';
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const waive = useCallback<EventRegValue['waive']>((regId, reason, by) => {
    const r = live.current.regs.find((x) => x.id === regId);
    if (!r) return;
    const e = eventOf(r.eventId);
    const amount = balanceOf(r);
    patch([regId], (v) => {
      const next: Registration = { ...v, claimedRef: undefined, payments: [...v.payments, { id: `${v.id}-w`, at: now(), amount, method: 'Waiver', reference: reason, receipt: 'Waiver', by }], history: [...v.history, { at: now(), by, action: `GHS ${amount} waived: ${reason}` }] };
      return { ...next, status: settle(next, e) };
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = useCallback<EventRegValue['decide']>((regIds, approve, by) => {
    const pending = live.current.regs.filter((r) => regIds.includes(r.id) && r.approval === 'Pending');
    pending.forEach((r) => {
      const e = eventOf(r.eventId);
      patch([r.id], (v) => {
        const next: Registration = { ...v, approval: approve ? 'Approved' : 'Rejected', history: [...v.history, { at: now(), by, action: approve ? 'Approved' : 'Rejected' }] };
        return { ...next, status: approve ? settle(next, e) : 'Cancelled' };
      });
    });
    return pending.length;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const assign = useCallback<EventRegValue['assign']>((regIds, p, by) => {
    const ok = live.current.regs.filter((r) => regIds.includes(r.id) && holdsPlace(r)).map((r) => r.id);
    patch(ok, (v) => ({ ...v, ...p, history: [...v.history, { at: now(), by, action: p.team ? `Team set to ${p.team}` : `Room set to ${p.room}` }] }));
    return ok.length;
  }, []);

  /** F9: the next on the waitlist gets the place, with a deadline to confirm or pay. */
  const promoteNext = (eventId: string, by: string, specific?: string) => {
    const e = eventOf(eventId);
    const x = eventSetup(e);
    const queue = live.current.regs.filter((r) => r.eventId === eventId && r.status === 'Waitlist').sort((a, b) => (a.waitPos ?? 0) - (b.waitPos ?? 0));
    const next = specific ? queue.find((r) => r.id === specific) : queue[0];
    if (!next) return undefined;
    const deadline = addDays(SVC_TODAY, waitlistDays.current);
    patch([next.id], (v) => {
      const moved: Registration = { ...v, status: 'Pending payment', waitPos: undefined, promoteDeadline: next.amount ? deadline : undefined, history: [...v.history, { at: now(), by, action: `Promoted from the waitlist${next.amount ? `; pay by ${deadline}` : ''}` }] };
      return { ...moved, status: settle(moved, e) };
    });
    setRegs((all) => all.map((r) => (r.eventId === eventId && r.status === 'Waitlist' && r.id !== next.id && (r.waitPos ?? 0) > (next.waitPos ?? 0) ? { ...r, waitPos: (r.waitPos ?? 1) - 1 } : r)));
    logSms(eventId, 'Waitlist promotion', 1, text(next, x.comms.waitlist, e) + (next.amount ? ` Please pay GHS ${next.amount} by ${deadline}.` : ''), by);
    return next;
  };

  const cancel = useCallback<EventRegValue['cancel']>((regId, reason, refund, by) => {
    const r = live.current.regs.find((x) => x.id === regId);
    if (!r) return 'Registration not found';
    const wasHolding = holdsPlace(r);
    const paid = paidOf(r);
    let requested = 0;
    if (refund) r.payments.forEach((p) => p.entryId && reverseEntry(p.entryId, `Refund: ${r.regNo} cancelled · ${reason}`, by) && requested++);
    patch([regId], (v) => ({ ...v, status: 'Cancelled', waitPos: undefined, history: [...v.history, { at: now(), by, action: `Cancelled: ${reason}${refund && paid ? ` · refund of GHS ${paid} sent to Finance as a reversal request` : ''}` }] }));
    const promoted = wasHolding ? promoteNext(r.eventId, by) : undefined;
    return `${r.regNo} cancelled${refund && paid ? ` · GHS ${paid} refund sent to Finance${requested < r.payments.filter((p) => p.method !== 'Waiver').length ? ' (older payments are refunded by the treasurer)' : ''}` : ''}${promoted ? ` · ${promoted.name} promoted from the waitlist` : ''}`;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const promote = useCallback<EventRegValue['promote']>((regId, by) => {
    const r = live.current.regs.find((x) => x.id === regId);
    if (!r || r.status !== 'Waitlist') return 'Not on the waitlist';
    const e = eventOf(r.eventId);
    if (live.current.regs.filter((v) => v.eventId === r.eventId && holdsPlace(v)).length >= eventSetup(e).reg.capacity) return 'No place is free. Cancel or raise the capacity first.';
    promoteNext(r.eventId, by, regId);
    return `${r.name} promoted and texted`;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addNote = useCallback<EventRegValue['addNote']>((regId, body, by) => {
    patch([regId], (v) => ({ ...v, notes: [...v.notes, { at: now(), by, text: body }] }));
  }, []);

  const checkIn = useCallback<EventRegValue['checkIn']>((regId, by) => {
    patch([regId], (v) => ({ ...v, checkedIn: now(), history: [...v.history, { at: now(), by, action: 'Checked in at the desk' }] }));
  }, []);

  const sendSms = useCallback<EventRegValue['sendSms']>((eventId, regIds, audience, body, by) => {
    logSms(eventId, audience, regIds.length, body, by);
    return regIds.length;
  }, []);

  const value = useMemo(() => ({ regs, sms, register, recordPayment, waive, decide, assign, cancel, promote, addNote, checkIn, sendSms }), [regs, sms, register, recordPayment, waive, decide, assign, cancel, promote, addNote, checkIn, sendSms]);
  return <EventRegContext.Provider value={value}>{children}</EventRegContext.Provider>;
}

export function useEventRegs() {
  const ctx = useContext(EventRegContext);
  if (!ctx) throw new Error('useEventRegs must be used inside EventRegProvider');
  return ctx;
}
