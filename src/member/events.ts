import { BRANCHES, ChurchEvent, SVC_TODAY, Scope, Ticket, eventSetup } from '../data/servicesData';
import { NewRegistrant } from '../context/EventRegContext';
import { Registration, RegStatus } from '../data/eventRegData';
import { MEMBER_ACCOUNTS, MemberAccount } from './accounts';
import { householdOf } from './family';
import { scopeName } from '../settings/branches';

/** Kofi's bookings were made against his People record (p-5); everyone else uses their account's person id. */
export const regPersonId = (a: MemberAccount) => (a.userId === 'u-agyemang' ? 'p-5' : a.personId);
/** The phone his bookings carry, so the event team sees one number. */
const regPhone = (a: MemberAccount) => (a.userId === 'u-agyemang' ? '024 412 0412' : a.phone);

/**
 * E3: my registrations, and the ones I booked for my household. Cancelled ones stay, to show refund status.
 * Matched on person records only: two people with the same name never see each other's bookings.
 */
export const myRegs = (regs: Registration[], a: MemberAccount) => {
  const me = regPersonId(a);
  return regs.filter((r) => r.personId === me || r.bookedById === me);
};

/** E2: events this person can see. Drafts, group and invite only events never show; visitors see public ones only. */
export function canSee(e: ChurchEvent, a: MemberAccount) {
  const v = eventSetup(e).visibility;
  return e.status !== 'Draft' && (v === 'Public' || (v === 'Members only' && a.kind !== 'visitor'));
}
export const memberEvents = (events: ChurchEvent[], a: MemberAccount) => events.filter((e) => canSee(e, a) && e.end >= SVC_TODAY).sort((x, y) => x.start.localeCompare(y.start));

/** Price line for a card: Free, one price, or From the lowest. */
export function priceLine(e: ChurchEvent) {
  const x = eventSetup(e);
  if (!x.reg.required) return 'Free, no registration';
  if (!x.paid) return 'Free';
  const prices = x.tickets.filter((t) => !t.until || SVC_TODAY <= t.until).map((t) => t.price);
  const low = Math.min(...prices);
  return prices.length > 1 && Math.max(...prices) !== low ? `From GHS ${low}` : `GHS ${low}`;
}

/** What to bring, from what the event offers. */
export function whatToBring(e: ChurchEvent): string[] {
  const l = eventSetup(e).logistics;
  const out = ['Your registration code on this phone'];
  if (l.accommodation.on) out.push('Bedding, towel and toiletries');
  if (eventSetup(e).multiDay) out.push('Clothes for each day');
  out.push('Bible, notebook and pen');
  if (l.medical) out.push('Any medicine you take');
  if (eventSetup(e).paid) out.push('Any balance still owed');
  return out;
}

export const REG_TONE: Record<RegStatus, 'ok' | 'wait' | 'stop' | 'info'> = { Confirmed: 'ok', 'Pending approval': 'info', 'Pending payment': 'wait', Waitlist: 'info', Cancelled: 'stop' };
export const REG_WORDS: Record<RegStatus, string> = { Confirmed: 'Confirmed', 'Pending approval': 'Awaiting approval', 'Pending payment': 'Awaiting payment', Waitlist: 'On the waitlist', Cancelled: 'Cancelled' };

/** The ticket that fits an age: Child under 13, Student under 23, otherwise the standard one. */
export function ticketFor(tickets: Ticket[], age: number) {
  const named = (n: string) => tickets.find((t) => t.name === n);
  const adult = tickets.find((t) => t.until) ?? tickets.find((t) => !['Child', 'Student', 'Day pass'].includes(t.name));
  return (age < 13 ? named('Child') : age < 23 ? named('Student') : undefined)?.id ?? adult?.id ?? tickets[0]?.id;
}

const female = /^(wife|mother|daughter|sister|aunt)/i;
const branchOf = (a: MemberAccount): Scope | 'Visitor' => {
  if (a.kind === 'visitor') return 'Visitor';
  const n = scopeName(a.branchId);
  return (BRANCHES as readonly string[]).includes(n) ? (n as Scope) : 'Ahodwo (Main)';
};

export interface Goer extends NewRegistrant {
  key: string;
  /** Me, Daughter, Son, or Someone else. */
  relation: string;
  /** Typed in by the member, so the details can change. */
  typed?: boolean;
}

/** Me first, then my household, each ready to register. */
export function whoCanGo(a: MemberAccount): Goer[] {
  const me: Goer = { key: 'me', relation: 'Me', name: a.fullName, phone: regPhone(a), branch: branchOf(a), gender: a.gender, age: a.age, personId: regPersonId(a), contact: a.kind === 'visitor' ? 'New visitor' : 'Member', answers: {} };
  const h = householdOf(a.userId);
  const family: Goer[] = (h?.others ?? []).map((r, i) => {
    const acct = r.userId ? MEMBER_ACCOUNTS.find((x) => x.userId === r.userId) : undefined;
    return { key: `f${i}`, relation: r.relation, name: r.name, phone: regPhone(a), branch: branchOf(a), gender: acct?.gender ?? (female.test(r.relation) ? 'Female' : 'Male'), age: r.age ?? acct?.age ?? 30, personId: acct ? regPersonId(acct) : undefined, contact: 'Member', answers: {} };
  });
  return [me, ...family];
}
