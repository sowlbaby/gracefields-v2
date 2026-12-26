import { Duty, SVC_TODAY, ServiceOccurrence, UNAVAILABLE, addDays } from '../data/servicesData';

/**
 * Services and duties as members see them (E1, E4). Only the public programme: no notes, approvals,
 * attendance counts or order of service. SERVER: the API sends only these fields to a member.
 */

export type ServiceFilter = 'mine' | 'all' | 'online';
export const WINDOW_DAYS = 28;

export interface PublicService {
  id: string;
  name: string;
  date: string;
  start: string;
  end: string;
  branch: string;
  venue: string;
  online?: string;
  sessions: { id: string; name: string; start: string; end: string; venue: string }[];
}

export const toPublic = (s: ServiceOccurrence): PublicService => ({
  id: s.id,
  name: s.name,
  date: s.date,
  start: s.start,
  end: s.end,
  branch: s.branch,
  venue: s.venue,
  online: s.online,
  sessions: s.sessions.map((x) => ({ id: x.id, name: x.name, start: x.start, end: x.end, venue: x.venue })),
});

/** Coming services by date: My branch (and church wide), All, or Online. */
export function memberServices(all: ServiceOccurrence[], filter: ServiceFilter, branch: string, today = SVC_TODAY): PublicService[] {
  const until = addDays(today, WINDOW_DAYS);
  return all
    .filter((s) => s.date >= today && s.date <= until && s.approval?.status !== 'Draft')
    .filter((s) => (filter === 'online' ? !!s.online || s.venue === 'Online' : filter === 'mine' ? s.branch === branch || s.branch === 'Church wide' : true))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
    .map(toPublic);
}

/** When to arrive for a duty: earlier for teams that set up the room. */
const EARLY = ['Ushers', 'Protocol', 'Media', 'Sound', 'Security', 'Hospitality', 'Counters'];
export function arrivalFor(role: string, start: string): string {
  const [h, m] = start.split(':').map(Number);
  const t = h * 60 + m - (EARLY.includes(role) ? 45 : 30);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export interface MyDuty {
  service: PublicService;
  duty: Duty;
  arrive: string;
  /** First names of others in the same role on that service. */
  team: string[];
}

export function myDuties(all: ServiceOccurrence[], person: string, today = SVC_TODAY): { upcoming: MyDuty[]; past: MyDuty[] } {
  const list = all.flatMap((s) =>
    s.roster
      .filter((d) => d.person === person)
      .map((d) => ({
        service: toPublic(s),
        duty: d,
        arrive: arrivalFor(d.role, s.start),
        team: s.roster.filter((x) => x.role === d.role && x.person && x.person !== person).map((x) => x.person!.split(' ')[0]),
      })),
  );
  return {
    upcoming: list.filter((x) => x.service.date >= today).sort((a, b) => a.service.date.localeCompare(b.service.date)),
    past: list.filter((x) => x.service.date < today).sort((a, b) => b.service.date.localeCompare(a.service.date)),
  };
}

/**
 * Days I am away. The roster skips people who are away, so planners do not put them on.
 * SERVER: saved to the person's availability.
 */
export function setAway(person: string, from: string, to: string): { ok: true } | { ok: false; why: string } {
  if (!from || !to) return { ok: false, why: 'Choose the first and last day.' };
  if (to < from) return { ok: false, why: 'The last day is before the first day.' };
  UNAVAILABLE[person] = `Away ${from} to ${to}`;
  return { ok: true };
}
export const awayOf = (person: string) => (UNAVAILABLE[person]?.startsWith('Away ') ? UNAVAILABLE[person] : null);
export function clearAway(person: string) {
  if (awayOf(person)) delete UNAVAILABLE[person];
}

export const mapLink = (s: PublicService) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.venue}, ${s.branch === 'Church wide' ? 'Gracefields Chapel' : s.branch}, Kumasi`)}`;

/** Only addresses inside the member app may be returned to after sign in. */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith('/mobile/member')) return null;
  return next;
}
