import { DemoUser } from '../settings/types';
import { canViewCare, CareCtx, isBranchPastor, isResidentPastor } from './access';
import { isLive } from '../settings/access';
import { Result } from './requests';
import { CareAlert, CareStore, PrayerRequest, ShareWhere, Testimony } from './types';

/**
 * Testimonies: when a prayer is answered, the person may choose to share it. Default is No.
 * A pastor approves before it is used. Withdrawing removes the words from the app and tells Media.
 */

export const SHARE_WHERE: ShareWhere[] = ['Sunday service', 'Newsletter', 'Website', 'Social media'];

const today = (now: string) => now.slice(0, 10);
const isPerson = (user: DemoUser, r: PrayerRequest) => r.privacy !== 'anonymous' && !!r.personId && user.personId === r.personId;
const live = (store: CareStore, r: PrayerRequest) => store.testimonies.find((t) => t.requestId === r.id && t.status !== 'Withdrawn');
export const testimonyOf = (store: CareStore, r: PrayerRequest) => live(store, r) ?? [...store.testimonies].reverse().find((t) => t.requestId === r.id);

const mediaAlerts = (ctx: CareCtx, now: string, tag: string): CareAlert[] =>
  ctx.config.mediaIds.map((userId, i) => ({ id: `al-${tag}-${now.replace(/\D/g, '').slice(0, 14)}-${i}`, userId, at: now, path: '/care/testimonies/approved' }));

/** The person who asked, or the pastor who owns the answered request. Never for an anonymous request: nobody knows who to ask. */
export const canOffer = (user: DemoUser, r: PrayerRequest, store: CareStore, ctx: CareCtx) =>
  r.status === 'Answered' && r.privacy !== 'anonymous' && !live(store, r) && canViewCare(user, r, ctx) && (r.ownerId === user.id || isPerson(user, r));

export interface NewTestimony {
  text: string;
  where: ShareWhere[];
  withName: boolean;
  until: string;
  /** The person agreed, in these words, to where and how it is shared. */
  consent: boolean;
}

export function offerTestimony(user: DemoUser, r: PrayerRequest, input: NewTestimony, store: CareStore, ctx: CareCtx): Result<Testimony> {
  if (!canOffer(user, r, store, ctx)) return { ok: false, why: 'This cannot be shared.' };
  const text = input.text.trim();
  if (text.length < 10) return { ok: false, why: 'Write a few words about what happened.' };
  if (text.length > 600) return { ok: false, why: 'Keep it under 600 characters.' };
  if (!input.where.length) return { ok: false, why: 'Choose where it may be shared.' };
  if (!input.until || input.until <= today(ctx.now)) return { ok: false, why: 'Choose a date it may be shared until.' };
  if (!input.consent) return { ok: false, why: 'The person must agree to where and how it is shared.' };
  const t: Testimony = {
    id: `ts-${ctx.now.replace(/\D/g, '').slice(0, 14)}-${store.testimonies.length + 1}`,
    requestId: r.id,
    branchId: r.branchId,
    text,
    where: input.where,
    withName: input.withName,
    name: input.withName ? r.personName : undefined,
    until: input.until,
    status: 'Waiting for a pastor',
    recordedBy: user.id,
    at: ctx.now,
  };
  const req = { ...r, activity: [...r.activity, { at: ctx.now, by: user.id, action: 'Testimony offered' }] };
  return { ok: true, store: { ...store, testimonies: [...store.testimonies, t], requests: store.requests.map((x) => (x.id === r.id ? req : x)) }, value: t };
}

/** The request's pastor or another pastor in the branch, but never the person who wrote it down. */
export const canApproveTestimony = (user: DemoUser, t: Testimony, r: PrayerRequest, ctx: CareCtx) =>
  t.status === 'Waiting for a pastor' && t.recordedBy !== user.id && canViewCare(user, r, ctx) && (r.ownerId === user.id || isBranchPastor(user, r.branchId));

export function approveTestimony(user: DemoUser, t: Testimony, r: PrayerRequest, store: CareStore, ctx: CareCtx): Result<Testimony> {
  if (!canApproveTestimony(user, t, r, ctx)) return { ok: false, why: t.recordedBy === user.id ? 'Another pastor must approve a testimony you wrote down.' : 'You cannot approve this.' };
  const next: Testimony = { ...t, status: 'Approved', approvedBy: user.id, approvedAt: ctx.now };
  return { ok: true, store: { ...store, testimonies: store.testimonies.map((x) => (x.id === t.id ? next : x)), alerts: [...store.alerts, ...mediaAlerts(ctx, ctx.now, 'ts')] }, value: next };
}

/** The person can always withdraw; so can the pastor caring for them. */
export const canWithdraw = (user: DemoUser, t: Testimony, r: PrayerRequest, ctx: CareCtx) =>
  t.status !== 'Withdrawn' && (isPerson(user, r) || ((r.ownerId === user.id || isResidentPastor(user, r.branchId)) && canViewCare(user, r, ctx)));

export function withdrawTestimony(user: DemoUser, t: Testimony, r: PrayerRequest, store: CareStore, ctx: CareCtx): Result<Testimony> {
  if (!canWithdraw(user, t, r, ctx)) return { ok: false, why: 'You cannot withdraw this.' };
  // The words and the name leave the app. Media is told, neutrally, to stop using it.
  const next: Testimony = { ...t, status: 'Withdrawn', text: '', name: undefined, where: [], withdrawnAt: ctx.now };
  const wasShared = t.status === 'Approved';
  return { ok: true, store: { ...store, testimonies: store.testimonies.map((x) => (x.id === t.id ? next : x)), alerts: wasShared ? [...store.alerts, ...mediaAlerts(ctx, ctx.now, 'tw')] : store.alerts }, value: next };
}

const holdsMedia = (user: DemoUser, ctx: CareCtx) => ctx.config.mediaIds.includes(user.id) && user.status === 'Active';
export const seesTestimonies = (user: DemoUser, ctx: CareCtx) => holdsMedia(user, ctx) || isBranchPastor(user) || user.assignments.some((a) => isLive(a) && a.roleId === 'general-overseer');

export interface SharedTestimony {
  id: string;
  text: string;
  name: string;
  where: ShareWhere[];
  until: string;
}

/** What Media may use: approved, in date, with the name only when the person chose that. Nothing about the request. */
export function sharedTestimonies(user: DemoUser, store: CareStore, ctx: CareCtx): SharedTestimony[] {
  if (!seesTestimonies(user, ctx)) return [];
  return store.testimonies
    .filter((t) => t.status === 'Approved' && t.until >= today(ctx.now))
    .map((t) => ({ id: t.id, text: t.text, name: t.withName && t.name ? t.name : 'Shared without a name', where: t.where, until: t.until }));
}

/** For pastors: testimonies on requests they may open. */
export const testimoniesFor = (user: DemoUser, store: CareStore, ctx: CareCtx) =>
  store.testimonies.filter((t) => {
    const r = store.requests.find((x) => x.id === t.requestId);
    return !!r && canViewCare(user, r, ctx);
  });
