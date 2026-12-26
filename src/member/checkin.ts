import { SERVICE_INSTANCES, ServiceInstance, isQrTokenValid } from '../data/attendanceData';

/**
 * Member check in (K1 to K4). Each part of a service is its own check in, so Bible study and the main
 * service are saved separately. SERVER: the server decides; these rules mirror it so the app can explain.
 */

export type Part = 'main' | 'bible';

export interface CheckInSession {
  /** Unique per part: the service id, plus ":bible" for Bible study. */
  id: string;
  serviceId: string;
  part: Part;
  name: string;
  start: string;
  opens: string;
  closes: string;
  branch: string;
  venue: string;
  status: ServiceInstance['status'];
  locationCheck: boolean;
  rotatingQr: boolean;
}

/** Where the sample services meet, for the one time location check. */
export const VENUE = { name: 'Main Auditorium, Ahodwo', lat: 6.6656, lng: -1.6163 };
export const NEAR_METRES = 300;

const fromInstance = (s: ServiceInstance): CheckInSession => ({
  id: s.id,
  serviceId: s.id,
  part: 'main',
  name: s.name,
  start: s.startTime,
  opens: s.windowOpens,
  closes: s.windowCloses,
  branch: s.branch,
  venue: s.branch === 'Online' ? 'Online' : VENUE.name,
  status: s.status,
  locationCheck: !!s.locationCheck,
  rotatingQr: !!s.rotatingQr,
});

/**
 * Today's sessions. The midweek service has Bible study before it in the sample, so a member sees two
 * separate choices. Sample data.
 */
export function todaysSessions(): CheckInSession[] {
  const today = SERVICE_INSTANCES.filter((s) => s.dayLabel === 'Today').map(fromInstance);
  const mid = today.find((s) => s.id === 'svc-mid-2312');
  const bible: CheckInSession[] = mid ? [{ ...mid, id: `${mid.id}:bible`, part: 'bible', name: 'Bible study', start: '15:00', opens: '14:45', closes: '16:00' }] : [];
  return [...bible, ...today];
}

export const sessionById = (id: string) => todaysSessions().find((s) => s.id === id);

/** The next service after today, for the Today card when nothing is open. */
export const nextService = () => SERVICE_INSTANCES.find((s) => s.status === 'Upcoming' && s.dayLabel !== 'Today');

export type CheckState = 'open' | 'opens' | 'closed' | 'already' | 'waiting' | 'expired' | 'wrong-branch' | 'none';

export interface StateCtx {
  memberBranch: string;
  /** Session ids this person is already checked in to. */
  done: Set<string>;
  /** Session ids saved offline and waiting to send. */
  waiting: Set<string>;
  /** The code from a scanned QR, if they came from one. */
  token?: string;
  now?: number;
}

export function stateOf(s: CheckInSession | undefined, ctx: StateCtx): CheckState {
  if (!s) return 'none';
  if (ctx.done.has(s.id)) return 'already';
  if (ctx.waiting.has(s.id)) return 'waiting';
  if (s.branch !== 'Online' && s.branch !== ctx.memberBranch) return 'wrong-branch';
  if (s.status === 'Closed') return 'closed';
  if (s.status === 'Upcoming') return 'opens';
  if (ctx.token !== undefined && s.rotatingQr && !isQrTokenValid(s.serviceId, ctx.token, ctx.now)) return 'expired';
  return 'open';
}

/** What a member reads for each state, with a next step whenever it did not work. */
export const STATE_TEXT: Record<Exclude<CheckState, 'open'>, { title: string; next?: string }> = {
  opens: { title: 'Check in opens soon' },
  closed: { title: 'Check in has closed', next: 'Ask an usher to check you in.' },
  already: { title: 'You are checked in. Welcome.' },
  waiting: { title: 'Waiting to send', next: 'It sends by itself when you are back online.' },
  expired: { title: 'That code has expired', next: 'Scan the new code on the screen.' },
  'wrong-branch': { title: 'This service is at another branch', next: 'Ask an usher to check you in.' },
  none: { title: 'No service today', next: 'See the next service on Home.' },
};
export const FAR_TEXT = { title: 'You seem too far from the venue', next: 'Move closer and try again, or ask an usher to check you in.' };
export const NO_LOCATION_TEXT = { title: 'We could not use your location', next: 'Ask an usher to check you in.' };

/** Metres between two points. The coordinates are used once and never saved. */
export function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const nearVenue = (p: { lat: number; lng: number }) => metres(p, VENUE) <= NEAR_METRES;

/* ---------------- Offline queue (K4) ---------------- */

export interface Waiting {
  id: string;
  sessionId: string;
  userId: string;
  token?: string;
  at: string;
}

/** One waiting item per person and session: tapping twice offline never makes two. */
export function enqueue(queue: Waiting[], item: Waiting): Waiting[] {
  return queue.some((q) => q.sessionId === item.sessionId && q.userId === item.userId) ? queue : [...queue, item];
}

export type SendResult = { ok: true } | { ok: false; why: string };

/**
 * Sends what is waiting. Each item goes once; the server ignores a second copy, so it is counted once.
 * Returns what is still waiting (nothing, unless a send failed for the connection) and what was refused.
 */
export function flush(queue: Waiting[], send: (w: Waiting) => SendResult | 'offline'): { left: Waiting[]; sent: Waiting[]; refused: { item: Waiting; why: string }[] } {
  const left: Waiting[] = [];
  const sent: Waiting[] = [];
  const refused: { item: Waiting; why: string }[] = [];
  for (const w of queue) {
    const r = send(w);
    if (r === 'offline') left.push(w);
    else if (r.ok) sent.push(w);
    else refused.push({ item: w, why: r.why });
  }
  return { left, sent, refused };
}

/* ---------------- My card (K6) ---------------- */

export const CARD_SECONDS = 60;
/** The usher desk code. It changes every minute and carries no name, phone or number. SERVER: signed. */
export function cardCode(userId: string, slot: number): string {
  let h = 2166136261;
  for (const ch of `card:${userId}:${slot}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return `GFC1-${(h >>> 0).toString(36).toUpperCase().padStart(7, '0')}`;
}
export const cardSlot = (now = Date.now()) => Math.floor(now / (CARD_SECONDS * 1000));

// Dev only: lets browser checks open or close today's sample services to see each Home state.
if (typeof window !== 'undefined' && (import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
  (window as unknown as { __checkinSample: unknown }).__checkinSample = {
    setStatus: (status: ServiceInstance['status']) => SERVICE_INSTANCES.filter((s) => s.dayLabel === 'Today').forEach((s) => { s.status = status; }),
  };
}
