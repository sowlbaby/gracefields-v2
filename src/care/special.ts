import { USER_BY_ID } from '../settings/people';
import { BranchId, DemoUser } from '../settings/types';
import { canViewCare, CareCtx, isBranchPastor, isResidentPastor, visibleCare } from './access';
import { Result } from './requests';
import { CareStore, PrayerRequest, SpecialSession } from './types';

/**
 * PC6: Special Tuesday. Collects the month's special requests, shares them out between the
 * branch pastors, and moves anything unfinished on. Nothing is ever dropped.
 */

export type SpecialRule = 'Last Tuesday' | 'First Tuesday' | 'Every Tuesday' | 'Every Friday';

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const atNoon = (iso: string) => new Date(iso.slice(0, 10) + 'T12:00:00Z');

/** The next session on or after today, from the Settings rule. */
export function nextSpecialDate(now: string, rule: SpecialRule = 'Last Tuesday'): string {
  const today = atNoon(now);
  const dow = rule === 'Every Friday' ? 5 : 2;
  if (rule === 'Every Tuesday' || rule === 'Every Friday') {
    const d = new Date(today);
    while (d.getUTCDay() !== dow) d.setUTCDate(d.getUTCDate() + 1);
    return ymd(d);
  }
  for (let m = 0; m < 3; m++) {
    const y = today.getUTCFullYear();
    const mo = today.getUTCMonth() + m;
    let d: Date;
    if (rule === 'First Tuesday') {
      d = new Date(Date.UTC(y, mo, 1, 12));
      while (d.getUTCDay() !== dow) d.setUTCDate(d.getUTCDate() + 1);
    } else {
      d = new Date(Date.UTC(y, mo + 1, 0, 12));
      while (d.getUTCDay() !== dow) d.setUTCDate(d.getUTCDate() - 1);
    }
    if (ymd(d) >= ymd(today)) return ymd(d);
  }
  return ymd(today);
}

/** This branch's coming session: once a session is finished, the one after it. */
export function sessionDate(store: CareStore, branch: BranchId, now: string, rule: SpecialRule): string {
  let d = nextSpecialDate(now, rule);
  for (let i = 0; i < 6 && store.specialSessions.some((s) => s.branchId === branch && s.date === d && s.closedAt); i++) {
    d = nextSpecialDate(new Date(atNoon(d).getTime() + 86400000).toISOString(), rule);
  }
  return d;
}

export const daysUntil = (now: string, date: string) => Math.round((atNoon(date).getTime() - atNoon(now).getTime()) / 86400000);

/** Only Prayer team and Pastors only requests can be special. */
export const canBeSpecial = (r: PrayerRequest) => (r.privacy === 'team' || r.privacy === 'pastors') && r.status !== 'Closed' && r.status !== 'Answered';

/** The session for a branch: its date, the special requests this person may see, and what is done. */
export function specialFor(user: DemoUser, store: CareStore, ctx: CareCtx, branch: BranchId, rule: SpecialRule) {
  const date = sessionDate(store, branch, ctx.now, rule);
  const session = store.specialSessions.find((s) => s.branchId === branch && s.date === date && !s.closedAt);
  const requests = visibleCare(user, store.requests, ctx).filter((r) => r.branchId === branch && r.special && canBeSpecial(r));
  const done = session?.done ?? [];
  return { date, daysLeft: daysUntil(ctx.now, date), requests, done, session };
}

const updateReq = (store: CareStore, r: PrayerRequest): CareStore => ({ ...store, requests: store.requests.map((x) => (x.id === r.id ? r : x)) });

/** Owner or Resident Pastor marks a request for (or out of) Special Tuesday. */
export function setSpecial(user: DemoUser, r: PrayerRequest, on: boolean, store: CareStore, ctx: CareCtx): Result<PrayerRequest> {
  if (!canViewCare(user, r, ctx) || !(r.ownerId === user.id || isResidentPastor(user, r.branchId))) return { ok: false, why: 'You cannot change this.' };
  if (on && !canBeSpecial(r)) return { ok: false, why: 'Only open Prayer team and Pastors only requests can go to Special Tuesday.' };
  const next: PrayerRequest = { ...r, special: on, specialPastorId: on ? r.specialPastorId : undefined, activity: [...r.activity, { at: ctx.now, by: user.id, action: on ? 'Added to Special Tuesday' : 'Removed from Special Tuesday' }] };
  return { ok: true, store: updateReq(store, next), value: next };
}

/** The Resident Pastor gives a special request to a branch pastor, who becomes a helper on it. */
export function assignSpecial(user: DemoUser, r: PrayerRequest, pastorId: string, store: CareStore, ctx: CareCtx): Result<PrayerRequest> {
  if (!isResidentPastor(user, r.branchId) || !canViewCare(user, r, ctx) || !r.special) return { ok: false, why: 'Only the Resident Pastor shares out Special Tuesday.' };
  const p = USER_BY_ID[pastorId];
  if (!p || !isBranchPastor(p, r.branchId)) return { ok: false, why: 'Choose a pastor in this branch.' };
  const helperIds = r.helperIds.filter((h) => h !== r.specialPastorId || h === r.ownerId);
  const next: PrayerRequest = { ...r, specialPastorId: pastorId, helperIds: pastorId === r.ownerId || helperIds.includes(pastorId) ? helperIds : [...helperIds, pastorId] };
  return { ok: true, store: updateReq(store, next), value: next };
}

/** Balance the load: share the unassigned special requests out so each pastor has about the same number. */
export function balanceSpecial(user: DemoUser, branch: BranchId, pastors: DemoUser[], store: CareStore, ctx: CareCtx, rule: SpecialRule): Result<number> {
  if (!isResidentPastor(user, branch) || !pastors.length) return { ok: false, why: 'Only the Resident Pastor shares out Special Tuesday.' };
  const { requests } = specialFor(user, store, ctx, branch, rule);
  const load = new Map(pastors.map((p) => [p.id, requests.filter((r) => r.specialPastorId === p.id).length]));
  let s = store;
  let n = 0;
  for (const r of requests.filter((x) => !x.specialPastorId)) {
    const [least] = [...load.entries()].sort((a, b) => a[1] - b[1]);
    const res = assignSpecial(user, s.requests.find((x) => x.id === r.id)!, least[0], s, ctx);
    if (res.ok) {
      s = res.store;
      load.set(least[0], least[1] + 1);
      n++;
    }
  }
  return { ok: true, store: s, value: n };
}

function sessionOf(store: CareStore, branch: BranchId, date: string): [CareStore, SpecialSession] {
  const found = store.specialSessions.find((s) => s.branchId === branch && s.date === date && !s.closedAt);
  if (found) return [store, found];
  const s: SpecialSession = { id: `sp-${branch}-${date}`, branchId: branch, date, done: [] };
  return [{ ...store, specialSessions: [...store.specialSessions, s] }, s];
}

/** Record that a request was prayed for at the session. */
export function markPrayed(user: DemoUser, r: PrayerRequest, store: CareStore, ctx: CareCtx, rule: SpecialRule): Result<SpecialSession> {
  if (!canViewCare(user, r, ctx) || !r.special || !(r.specialPastorId === user.id || isResidentPastor(user, r.branchId) || r.ownerId === user.id)) return { ok: false, why: 'You cannot record this.' };
  const [s1, session] = sessionOf(store, r.branchId, sessionDate(store, r.branchId, ctx.now, rule));
  if (session.done.includes(r.id)) return { ok: true, store: s1, value: session };
  const next = { ...session, done: [...session.done, r.id] };
  const withReq = updateReq(s1, { ...r, status: r.status === 'Open' ? 'Praying' : r.status, activity: [...r.activity, { at: ctx.now, by: user.id, action: 'Prayed for at Special Tuesday' }] });
  return { ok: true, store: { ...withReq, specialSessions: withReq.specialSessions.map((x) => (x.id === next.id ? next : x)) }, value: next };
}

/**
 * Finish the session. Prayed-for requests leave the special list. Unfinished ones move to the next
 * session, or back to their owner with a next step if the pastor chooses. Never dropped.
 */
export function finishSession(user: DemoUser, branch: BranchId, carry: 'next' | 'owner', store: CareStore, ctx: CareCtx, rule: SpecialRule): Result<{ prayed: number; moved: number }> {
  if (!isResidentPastor(user, branch)) return { ok: false, why: 'Only the Resident Pastor finishes the session.' };
  const [s1, session] = sessionOf(store, branch, sessionDate(store, branch, ctx.now, rule));
  // Every special request in the branch, not only the ones this pastor can see: nothing may be left behind.
  const special = s1.requests.filter((r) => r.branchId === branch && r.special && canBeSpecial(r));
  let prayed = 0;
  let moved = 0;
  const requests = s1.requests.map((r) => {
    if (!special.includes(r)) return r;
    if (session.done.includes(r.id)) {
      prayed++;
      return { ...r, special: false, specialPastorId: undefined };
    }
    moved++;
    return carry === 'next'
      ? { ...r, activity: [...r.activity, { at: ctx.now, by: user.id, action: 'Moved to the next Special Tuesday' }] }
      : { ...r, special: false, specialPastorId: undefined, nextStep: 'Pray: carried over from Special Tuesday', nextDate: ctx.now.slice(0, 10), activity: [...r.activity, { at: ctx.now, by: user.id, action: r.ownerId ? 'Returned to its owner from Special Tuesday' : 'Returned to the Resident Pastor from Special Tuesday' }] };
  });
  const closed = { ...session, closedAt: ctx.now };
  return { ok: true, store: { ...s1, requests, specialSessions: s1.specialSessions.map((x) => (x.id === closed.id ? closed : x)) }, value: { prayed, moved } };
}
