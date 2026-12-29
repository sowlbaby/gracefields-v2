import { BRANCHES, ChurchEvent, INITIAL_EVENTS, PayMethod, SVC_TODAY, Scope, addDays, daysBetween, eventSetup, fmtDay } from './servicesData';

/* ---------------- event registrations (S14 to S16, F7 to F9) ---------------- */

export type RegStatus = 'Confirmed' | 'Pending approval' | 'Pending payment' | 'Waitlist' | 'Cancelled';
export type PayStatus = 'Unpaid' | 'Part paid' | 'Paid' | 'Waived' | 'Free';
export interface RegPayment {
  id: string;
  at: string;
  amount: number;
  method: PayMethod | 'Waiver';
  reference?: string;
  receipt: string;
  by: string;
  /** Finance entry posted for this payment. */
  entryId?: string;
}
export interface Registration {
  id: string;
  regNo: string;
  eventId: string;
  name: string;
  phone: string;
  branch: Scope | 'Visitor';
  gender: 'Male' | 'Female';
  age: number;
  /** Linked person record, when the duplicate check found one. */
  personId?: string;
  contact: 'Member' | 'Linked' | 'New visitor';
  ticketId?: string;
  amount: number;
  payments: RegPayment[];
  /** Reference the registrant gave for MoMo or bank, waiting to be recorded. */
  claimedRef?: { method: PayMethod; reference: string };
  status: RegStatus;
  approval: 'Not needed' | 'Pending' | 'Approved' | 'Rejected';
  room?: string;
  team?: string;
  checkedIn?: string;
  answers: Record<string, string>;
  notes: { at: string; by: string; text: string }[];
  history: { at: string; by: string; action: string }[];
  registeredAt: string;
  /** Registered by someone else in the same booking. */
  bookedBy?: string;
  /** Person record of whoever booked, when they booked from the member app. Bookings are matched on this, never the name. */
  bookedById?: string;
  waitPos?: number;
  promoteDeadline?: string;
}
export interface SmsLog {
  id: string;
  at: string;
  eventId: string;
  audience: string;
  recipients: number;
  text: string;
  by: string;
}

export const paidOf = (r: Registration) => r.payments.filter((p) => p.method !== 'Waiver').reduce((n, p) => n + p.amount, 0);
export const waivedOf = (r: Registration) => r.payments.filter((p) => p.method === 'Waiver').reduce((n, p) => n + p.amount, 0);
export const balanceOf = (r: Registration) => Math.max(0, r.amount - paidOf(r) - waivedOf(r));
export function payStatus(r: Registration): PayStatus {
  if (r.amount === 0) return 'Free';
  if (waivedOf(r) >= r.amount) return 'Waived';
  if (balanceOf(r) === 0) return 'Paid';
  return paidOf(r) + waivedOf(r) > 0 ? 'Part paid' : 'Unpaid';
}
/** Holds a place: everything except the waitlist and cancellations. */
export const holdsPlace = (r: Registration) => r.status !== 'Waitlist' && r.status !== 'Cancelled';

export type GateState = 'open' | 'waitlist' | 'closed' | 'soon' | 'none' | 'draft' | 'full';
/** Why the Register button is not available, if it is not. */
export function regGate(e: ChurchEvent, regs: Registration[]): { state: GateState; text: string; left?: number } {
  const x = eventSetup(e);
  if (e.status === 'Draft') return { state: 'draft', text: 'Not published yet' };
  if (!x.reg.required) return { state: 'none', text: 'No registration needed. Just come.' };
  if (e.end < SVC_TODAY || x.reg.closes < SVC_TODAY || e.status === 'Closed') return { state: 'closed', text: 'Registration has closed' };
  if (x.reg.opens > SVC_TODAY) return { state: 'soon', text: `Registration opens ${fmtDay(x.reg.opens, { weekday: 'short', day: 'numeric', month: 'long' })}` };
  const taken = regs.filter(holdsPlace).length;
  if (taken >= x.reg.capacity) return x.reg.waitlist ? { state: 'waitlist', text: 'Full. Join the waitlist and we will text you if a place opens.' } : { state: 'full', text: 'Full' };
  return { state: 'open', text: `${x.reg.capacity - taken} places left`, left: x.reg.capacity - taken };
}
export const ageBand = (age: number) => (age < 13 ? 'Under 13' : age < 18 ? '13 to 17' : age < 25 ? '18 to 24' : age < 40 ? '25 to 39' : age < 60 ? '40 to 59' : '60+');
export const AGE_BANDS = ['Under 13', '13 to 17', '18 to 24', '25 to 39', '40 to 59', '60+'];
const PREFIX: Record<string, string> = { 'ev-koinonia-camp': 'KC27', 'ev-gospel-360': 'G360', 'ev-youth-retreat': 'YLR26', 'ev-charis-fire': 'CFC27' };
export const regPrefix = (eventId: string) => PREFIX[eventId] ?? eventId.replace(/^ev-/, '').split('-').map((w) => w[0]?.toUpperCase()).join('').slice(0, 4);
export const regNoFor = (eventId: string, n: number) => `${regPrefix(eventId)}-${String(n).padStart(4, '0')}`;

/** The member persona's household, offered when registering family. */
export const MEMBER_HOUSEHOLD = [
  { name: 'Ama Agyemang', relation: 'Spouse', gender: 'Female' as const, age: 32 },
  { name: 'Esi Agyemang', relation: 'Daughter', gender: 'Female' as const, age: 14 },
  { name: 'Kwame Agyemang', relation: 'Son', gender: 'Male' as const, age: 9 },
];
/** Where event fees are paid: the events MoMo number and account, with the registration number as reference. */
export const EVENT_MOMO = { number: '055 123 4567', name: 'Gracefields Chapel' };
export const EVENT_BANK = { bank: 'GCB Bank, Adum', account: '1021 3040 5011 22', name: 'Gracefields Chapel Events' };
/** Demo OTP so the sign-in step can be tried. */
export const DEMO_OTP = '123456';

/* ---------------- seeded registrations ---------------- */

const FIRST_M = ['Kwame', 'Kofi', 'Yaw', 'Kwabena', 'Kwesi', 'Kojo', 'Kwaku', 'Samuel', 'Daniel', 'Emmanuel', 'Isaac', 'Michael', 'Joseph', 'Prince', 'Eric', 'Bernard', 'Richard', 'Collins'];
const FIRST_F = ['Ama', 'Akosua', 'Abena', 'Adwoa', 'Afua', 'Esi', 'Efua', 'Yaa', 'Akua', 'Grace', 'Comfort', 'Mercy', 'Gifty', 'Rita', 'Lydia', 'Hannah', 'Priscilla', 'Vida'];
const LAST = ['Mensah', 'Owusu', 'Boateng', 'Asante', 'Osei', 'Agyei', 'Appiah', 'Darko', 'Frimpong', 'Amoah', 'Antwi', 'Sarpong', 'Ofori', 'Yeboah', 'Kusi', 'Nkansah', 'Acheampong', 'Opoku', 'Bonsu', 'Addo', 'Tetteh', 'Quaye', 'Badu', 'Amponsah'];
function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function seedEvent(e: ChurchEvent, active: number, waitlist: number, unpaid: number): Registration[] {
  const x = eventSetup(e);
  const r = rng(e.id);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const span = Math.max(1, daysBetween(x.reg.opens, e.end < SVC_TODAY ? x.reg.closes : SVC_TODAY < x.reg.closes ? SVC_TODAY : x.reg.closes));
  const past = e.end < SVC_TODAY;
  const tickets = x.paid ? x.tickets.filter((t) => !t.until) : [];
  const early = x.tickets.find((t) => t.until);
  const teams = x.logistics.teams.on ? x.logistics.teams.names : [];
  const rooms = x.logistics.accommodation.rooms;
  const used = new Set<string>();
  const out: Registration[] = [];
  // Unpaid ones are picked across the list so balances are not all at the end.
  const unpaidAt = new Set<number>();
  while (unpaidAt.size < Math.min(unpaid, active)) unpaidAt.add(Math.floor(r() * active));
  for (let i = 0; i < active + waitlist; i++) {
    const gender = r() < 0.52 ? 'Female' : 'Male';
    let name = '';
    do name = `${pick(gender === 'Female' ? FIRST_F : FIRST_M)} ${pick(LAST)}`; while (used.has(name) && used.size < 400);
    if (used.has(name)) name = `${name} ${String.fromCharCode(65 + (i % 26))}.`;
    used.add(name);
    const ticket = tickets.length ? (r() < 0.6 ? tickets[0] : pick(tickets)) : undefined;
    const age = ticket?.name === 'Child' ? 6 + Math.floor(r() * 7) : ticket?.name === 'Student' ? 13 + Math.floor(r() * 10) : e.type === 'Retreat' ? 18 + Math.floor(r() * 12) : 19 + Math.floor(r() * 45);
    // Registrations cluster right after opening and before closing.
    const t = r();
    const day = addDays(x.reg.opens, Math.min(span, Math.floor(span * (t < 0.35 ? t * 0.6 : t < 0.75 ? 0.2 + (t - 0.35) : 0.6 + (t - 0.75) * 1.6))));
    const isEarly = early && day <= early.until! && ticket?.name === 'Adult';
    const amount = isEarly ? early!.price : ticket?.price ?? 0;
    const onWait = i >= active;
    const owes = !onWait && unpaidAt.has(i);
    const partial = owes && x.partial && r() < 0.55;
    const paid = onWait || amount === 0 ? 0 : owes ? (partial ? Math.round(amount * (r() < 0.5 ? 0.5 : 0.33)) : 0) : amount;
    const method: PayMethod = r() < 0.55 ? 'MoMo' : r() < 0.75 ? 'Cash' : 'Bank';
    const n = i + 1;
    const branch: Scope = r() < 0.55 ? 'Ahodwo (Main)' : pick(BRANCHES.slice(1));
    const at = `${day}T${String(7 + Math.floor(r() * 14)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}:00Z`;
    out.push({
      id: `${e.id}-r${n}`,
      regNo: regNoFor(e.id, n),
      eventId: e.id,
      name,
      phone: `0${pick(['24', '54', '55', '20', '27'])} ${String(100 + Math.floor(r() * 900))} ${String(1000 + Math.floor(r() * 9000))}`,
      branch: r() < 0.06 ? 'Visitor' : branch,
      gender,
      age,
      contact: r() < 0.06 ? 'New visitor' : 'Member',
      ticketId: isEarly ? early!.id : ticket?.id,
      amount,
      payments: paid ? [{ id: `${e.id}-r${n}-p1`, at, amount: paid, method, reference: method === 'Cash' ? undefined : `${method === 'MoMo' ? 'MP' : 'BT'}${String(Math.floor(r() * 1e9)).padStart(9, '0')}`, receipt: `RCP-${regPrefix(e.id)}-${String(n).padStart(4, '0')}`, by: 'Deaconess Comfort Ansah' }] : [],
      status: onWait ? 'Waitlist' : owes && paid === 0 ? 'Pending payment' : 'Confirmed',
      approval: 'Not needed',
      room: !onWait && rooms.length && r() < 0.5 ? (() => {
        const fits = rooms.filter((rm) => rm.gender === 'Mixed' || rm.gender === gender);
        return fits.length ? pick(fits).name : undefined;
      })() : undefined,
      team: !onWait && teams.length && r() < 0.6 ? pick(teams) : undefined,
      checkedIn: past && r() < 0.93 ? `${e.start}T${e.startTime}:00Z` : undefined,
      answers: { 'f-tshirt': pick(['S', 'M', 'L', 'XL']), ...(r() < 0.12 ? { 'f-medical': pick(['Asthma', 'No pork', 'Peanut allergy', 'Vegetarian', 'Diabetic']) } : {}) },
      notes: [],
      history: [{ at, by: name, action: onWait ? 'Joined the waitlist' : 'Registered' }, ...(paid ? [{ at, by: 'Deaconess Comfort Ansah', action: `Payment GHS ${paid} recorded` }] : [])],
      registeredAt: at,
      waitPos: onWait ? i - active + 1 : undefined,
    });
  }
  return out;
}

/** Kofi (the member persona) is booked on the camp with two of his household, part paid. */
function memberBooking(e: ChurchEvent, start: number): Registration[] {
  const base = { eventId: e.id, phone: '024 412 0412', branch: 'Ahodwo (Main)' as Scope, contact: 'Member' as const, approval: 'Not needed' as const, notes: [], registeredAt: '2026-11-18T19:20:00Z', answers: { 'f-tshirt': 'L' } };
  return [
    { ...base, id: `${e.id}-kofi`, regNo: regNoFor(e.id, start), name: 'Kofi Agyemang', gender: 'Male', age: 34, personId: 'p-5', ticketId: 't-early', amount: 120, team: 'Blue', room: 'Dorm A', status: 'Confirmed', payments: [{ id: 'kofi-p1', at: '2026-11-18T19:25:00Z', amount: 120, method: 'MoMo', reference: 'MP254118930', receipt: `RCP-${regPrefix(e.id)}-${start}`, by: 'Deaconess Comfort Ansah' }], history: [{ at: '2026-11-18T19:20:00Z', by: 'Kofi Agyemang', action: 'Registered with 2 others' }] },
    { ...base, id: `${e.id}-esi`, regNo: regNoFor(e.id, start + 1), name: 'Esi Agyemang', gender: 'Female', age: 14, ticketId: 't-student', amount: 100, team: 'Blue', status: 'Confirmed', bookedBy: 'Kofi Agyemang', bookedById: 'p-5', payments: [{ id: 'esi-p1', at: '2026-11-18T19:25:00Z', amount: 50, method: 'MoMo', reference: 'MP254118931', receipt: `RCP-${regPrefix(e.id)}-${start + 1}`, by: 'Deaconess Comfort Ansah' }], answers: { 'f-tshirt': 'S', 'f-guardian': 'Kofi Agyemang · 024 412 0412' }, history: [{ at: '2026-11-18T19:20:00Z', by: 'Kofi Agyemang', action: 'Registered by Kofi Agyemang' }] },
    { ...base, id: `${e.id}-kwame`, regNo: regNoFor(e.id, start + 2), name: 'Kwame Agyemang', gender: 'Male', age: 9, ticketId: 't-child', amount: 50, status: 'Pending payment', bookedBy: 'Kofi Agyemang', bookedById: 'p-5', payments: [], answers: { 'f-tshirt': 'XS', 'f-guardian': 'Kofi Agyemang · 024 412 0412' }, history: [{ at: '2026-11-18T19:20:00Z', by: 'Kofi Agyemang', action: 'Registered by Kofi Agyemang' }] },
  ];
}

/** Kofi went to the youth retreat as a leader and checked in, so the member app can ask for feedback and offer a certificate. */
function memberAttended(e: ChurchEvent, n: number): Registration {
  return { id: `${e.id}-kofi`, regNo: regNoFor(e.id, n), eventId: e.id, name: 'Kofi Agyemang', phone: '024 412 0412', branch: 'Ahodwo (Main)', gender: 'Male', age: 34, personId: 'p-5', contact: 'Member', ticketId: 't-std', amount: 80, payments: [{ id: 'kofi-yr-p1', at: '2026-10-12T10:00:00Z', amount: 80, method: 'MoMo', reference: 'MP254001122', receipt: `RCP-${regPrefix(e.id)}-${n}`, by: 'Deaconess Comfort Ansah' }], status: 'Confirmed', approval: 'Not needed', checkedIn: '2026-11-20T16:05:00Z', answers: {}, notes: [], history: [{ at: '2026-10-12T09:55:00Z', by: 'Kofi Agyemang', action: 'Registered' }], registeredAt: '2026-10-12T09:55:00Z' };
}
const ev = (id: string) => INITIAL_EVENTS.find((e) => e.id === id)!;
export const INITIAL_REGISTRATIONS: Registration[] = [
  ...seedEvent(ev('ev-youth-retreat'), 112, 0, 0),
  ...seedEvent(ev('ev-koinonia-camp'), 297, 14, 36),
  ...memberBooking(ev('ev-koinonia-camp'), 312),
  memberAttended(ev('ev-youth-retreat'), 113),
  ...seedEvent(ev('ev-gospel-360'), 46, 0, 9),
].map((r) => (r.eventId === 'ev-gospel-360' && Number(r.regNo.slice(-4)) % 11 === 0 ? { ...r, approval: 'Pending' as const, status: 'Pending approval' as const } : r));

/** Volunteers signed up so far, for the dashboard. */
export const VOLUNTEERS_FILLED: Record<string, Record<string, number>> = {
  'ev-koinonia-camp': { Ushers: 10, Kitchen: 5, 'First aid': 3, Security: 2 },
  'ev-gospel-360': { Ushers: 4 },
};
