import { DemoUser } from '../settings/types';
import { canViewCare, CareCtx, isBranchPastor, onPrayerTeam } from './access';
import { homeBranch, Result } from './requests';
import { CareStore, PrayerList, PrayerRequest } from './types';

/**
 * PC7: prayer lists for GEM, All Night Prayer or a service. Only Prayer team requests can be on a list.
 * Each line shows the category and first name, or no name if the person asked.
 */

export const canKeepLists = (user: DemoUser, ctx: CareCtx) => isBranchPastor(user) || onPrayerTeam(user, ctx);

/** What a list shows for one request: category and first name, or the category alone. Read in meetings. */
export function listLine(r: PrayerRequest): { title: string; text: string } {
  const first = r.nameInMeetings && r.personName ? r.personName.split(/\s+/)[0] : undefined;
  return { title: first ? `${r.category} · ${first}` : `${r.category} · a request`, text: r.text };
}

/** The requests on a list this person may still see: ones made more private, closed or answered drop off. */
export function listItems(user: DemoUser, list: PrayerList, store: CareStore, ctx: CareCtx): PrayerRequest[] {
  return list.items
    .map((id) => store.requests.find((r) => r.id === id))
    .filter((r): r is PrayerRequest => !!r && r.privacy === 'team' && r.status !== 'Closed' && canViewCare(user, r, ctx));
}

export function createList(user: DemoUser, input: { name: string; kind: PrayerList['kind']; serviceId?: string; expiresOn: string }, store: CareStore, ctx: CareCtx): Result<PrayerList> {
  if (!canKeepLists(user, ctx)) return { ok: false, why: 'Only pastors and the prayer team keep prayer lists.' };
  if (!input.name.trim()) return { ok: false, why: 'Give the list a name.' };
  if (!input.expiresOn || input.expiresOn <= ctx.now.slice(0, 10)) return { ok: false, why: 'Choose an expiry date after today.' };
  const list: PrayerList = { id: `pl-${ctx.now.replace(/\D/g, '').slice(0, 14)}`, name: input.name.trim(), kind: input.kind, serviceId: input.serviceId, branchId: homeBranch(user), createdBy: user.id, items: [], expiresOn: input.expiresOn, createdAt: ctx.now };
  return { ok: true, store: { ...store, prayerLists: [list, ...store.prayerLists] }, value: list };
}

const listOk = (user: DemoUser, list: PrayerList | undefined, ctx: CareCtx): list is PrayerList => !!list && canKeepLists(user, ctx) && list.branchId === homeBranch(user);

export function addToList(user: DemoUser, listId: string, r: PrayerRequest, store: CareStore, ctx: CareCtx): Result<PrayerList> {
  const list = store.prayerLists.find((l) => l.id === listId);
  if (!listOk(user, list, ctx)) return { ok: false, why: 'Not found.' };
  if (r.privacy !== 'team') return { ok: false, why: 'Only Prayer team requests can go on a prayer list.' };
  if (!canViewCare(user, r, ctx) || r.status === 'Closed') return { ok: false, why: 'This request cannot be added.' };
  if (list.items.includes(r.id)) return { ok: true, store, value: list };
  const next = { ...list, items: [...list.items, r.id] };
  return { ok: true, store: { ...store, prayerLists: store.prayerLists.map((l) => (l.id === listId ? next : l)) }, value: next };
}

export function removeFromList(user: DemoUser, listId: string, requestId: string, store: CareStore, ctx: CareCtx): Result<PrayerList> {
  const list = store.prayerLists.find((l) => l.id === listId);
  if (!listOk(user, list, ctx)) return { ok: false, why: 'Not found.' };
  const next = { ...list, items: list.items.filter((i) => i !== requestId) };
  return { ok: true, store: { ...store, prayerLists: store.prayerLists.map((l) => (l.id === listId ? next : l)) }, value: next };
}

export const listsFor = (user: DemoUser, store: CareStore, ctx: CareCtx) => (canKeepLists(user, ctx) ? store.prayerLists.filter((l) => l.branchId === homeBranch(user)) : []);
