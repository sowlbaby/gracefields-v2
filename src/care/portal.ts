import { DEMO_USERS } from '../settings/people';
import { isLive } from '../settings/access';
import { BranchId, DemoUser } from '../settings/types';
import { isResidentPastor } from './access';
import { createRequest, MAX_TEXT, Result } from './requests';
import { CareAlert, CareStore, PrayerRequest, RecordRequest } from './types';

/**
 * The member portal: a member sees their own named requests and status, adds an update, marks one answered,
 * withdraws it, or asks for a pastor to call or visit. Members never see pastoral notes or who did what.
 */

const mine = (user: DemoUser, r: PrayerRequest) => r.privacy !== 'anonymous' && !!r.personId && r.personId === user.personId;
export const myRequests = (user: DemoUser, store: CareStore) => store.requests.filter((r) => mine(user, r)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** What the member sees as the status. Never the next step or notes. */
export const memberStatus = (r: PrayerRequest) =>
  r.status === 'Closed' ? (r.activity.some((a) => a.action === 'Withdrawn by the person') ? 'Withdrawn' : 'Closed') : r.status === 'Answered' ? 'Answered' : r.ownerId ? 'A pastor is caring for this' : 'Received';

const stampId = (now: string, n: number) => `${now.replace(/\D/g, '').slice(0, 14)}-${n}`;
const alert = (userId: string | undefined, path: string, now: string, n: number): CareAlert[] => (userId ? [{ id: `al-m-${stampId(now, n)}`, userId, at: now, path }] : []);
const rpOf = (branch: BranchId) => DEMO_USERS.find((u) => u.status === 'Active' && isResidentPastor(u, branch));
/** The owner hears about it; until there is one, the Resident Pastor. */
const carerOf = (r: PrayerRequest) => r.ownerId ?? r.sentTo ?? rpOf(r.branchId)?.id;

function change(store: CareStore, r: PrayerRequest, patch: Partial<PrayerRequest>, by: string, action: string, now: string): CareStore {
  const next = { ...r, ...patch, activity: [...r.activity, { at: now, by, action }] };
  return { ...store, requests: store.requests.map((x) => (x.id === r.id ? next : x)), alerts: [...store.alerts, ...alert(carerOf(r), `/care/my-care/request/${r.ref}`, now, store.alerts.length)] };
}

export function addUpdate(user: DemoUser, r: PrayerRequest, text: string, store: CareStore, now: string): Result<PrayerRequest> {
  if (!mine(user, r) || r.status === 'Closed') return { ok: false, why: 'You cannot update this request.' };
  const t = text.trim();
  if (!t) return { ok: false, why: 'Write a short update.' };
  if (t.length > MAX_TEXT) return { ok: false, why: `Keep it under ${MAX_TEXT} characters.` };
  const s = change(store, r, { updates: [...(r.updates ?? []), { at: now, text: t }] }, user.id, 'The person added an update', now);
  return { ok: true, store: s, value: s.requests.find((x) => x.id === r.id)! };
}

export function markAnsweredByMember(user: DemoUser, r: PrayerRequest, store: CareStore, now: string): Result<PrayerRequest> {
  if (!mine(user, r) || r.status === 'Closed' || r.status === 'Answered') return { ok: false, why: 'You cannot change this request.' };
  const s = change(store, r, { status: 'Answered', nextStep: undefined, nextDate: undefined }, user.id, 'The person marked it answered', now);
  return { ok: true, store: s, value: s.requests.find((x) => x.id === r.id)! };
}

export function withdrawRequest(user: DemoUser, r: PrayerRequest, store: CareStore, now: string): Result<PrayerRequest> {
  if (!mine(user, r) || r.status === 'Closed') return { ok: false, why: 'You cannot withdraw this request.' };
  const s = change(store, r, { status: 'Closed', special: false, nextStep: undefined, nextDate: undefined }, user.id, 'Withdrawn by the person', now);
  // Off every prayer list at once.
  const out = { ...s, prayerLists: s.prayerLists.map((l) => ({ ...l, items: l.items.filter((id) => id !== r.id) })) };
  return { ok: true, store: out, value: out.requests.find((x) => x.id === r.id)! };
}

/** On an existing request, or as a new Pastors only request when there is none. */
export function askPastor(user: DemoUser, how: 'Call' | 'Visit', r: PrayerRequest | undefined, store: CareStore, now: string, branchId: BranchId, personName: string): Result<PrayerRequest> {
  if (r) {
    if (!mine(user, r) || r.status === 'Closed') return { ok: false, why: 'You cannot change this request.' };
    const s = change(store, r, { wantsContact: true, contactBy: how }, user.id, `Asked for a ${how.toLowerCase()}`, now);
    return { ok: true, store: s, value: s.requests.find((x) => x.id === r.id)! };
  }
  if (!user.personId) return { ok: false, why: 'Sign in as a member to ask.' };
  const res = createRequest(
    user,
    { personId: user.personId, personName, anonymous: false, category: 'Other', text: how === 'Call' ? 'Please ask a pastor to call me.' : 'Please ask a pastor to visit me.', privacy: 'pastors', wantsContact: true, contactBy: how, source: 'Member portal', branchId },
    store,
    now,
  );
  if (!res.ok) return res;
  return { ...res, store: { ...res.store, alerts: [...res.store.alerts, ...alert(rpOf(branchId)?.id, `/care/my-care/request/${res.value.ref}`, now, res.store.alerts.length)] } };
}

/** P3: a call or visit, for me or someone else, with a preferred time. */
export function askVisit(user: DemoUser, input: { how: 'Call' | 'Visit'; other?: string; when?: string }, store: CareStore, now: string, branchId: BranchId, personName: string): Result<PrayerRequest> {
  if (!user.personId) return { ok: false, why: 'Sign in as a member to ask.' };
  const other = input.other?.trim();
  if (input.other !== undefined && !other) return { ok: false, why: 'Who is it for?' };
  const verb = input.how === 'Call' ? 'call' : 'visit';
  const text = `${other ? `Please ${verb} ${other}.` : `Please ${verb} me.`}${input.when ? ` Best time: ${input.when}.` : ''}`.slice(0, MAX_TEXT);
  const res = createRequest(user, { personId: user.personId, personName, anonymous: false, category: 'Other', text, privacy: 'pastors', wantsContact: true, contactBy: input.how, source: 'Member portal', branchId }, store, now);
  if (!res.ok) return res;
  return { ...res, store: { ...res.store, alerts: [...res.store.alerts, ...alert(rpOf(branchId)?.id, `/care/my-care/request/${res.value.ref}`, now, res.store.alerts.length)] } };
}

/**
 * P4: ask for support. It reaches the pastors only; a pastor raises the welfare request with the person's agreement.
 * SERVER: route to the approved welfare team and store the document in private storage, never in the browser.
 */
export function askSupport(user: DemoUser, input: { need: string; reason: string; document?: string }, store: CareStore, now: string, branchId: BranchId, personName: string): Result<PrayerRequest> {
  if (!user.personId) return { ok: false, why: 'Sign in as a member to ask.' };
  if (!input.need) return { ok: false, why: 'Choose what you need.' };
  if (input.reason.trim().length < 3) return { ok: false, why: 'Say in a few words why.' };
  const res = createRequest(user, { personId: user.personId, personName, anonymous: false, category: 'Finance', text: `Support: ${input.need}. ${input.reason.trim()}`.slice(0, MAX_TEXT), privacy: 'pastors', wantsContact: true, contactBy: 'Call', source: 'Member portal', branchId }, store, now);
  if (!res.ok) return res;
  const value = { ...res.value, support: { need: input.need, document: input.document } };
  const requests = res.store.requests.map((r) => (r.id === value.id ? value : r));
  return { ok: true, value, store: { ...res.store, requests, alerts: [...res.store.alerts, ...alert(rpOf(branchId)?.id, `/care/my-care/request/${value.ref}`, now, res.store.alerts.length)] } };
}

/* ---------------- Asking to see my record ---------------- */

const has = (user: DemoUser, roles: string[]) => user.status === 'Active' && user.assignments.some((a) => isLive(a) && roles.includes(a.roleId));
/** Administration receives these requests. They see a name and a date, never anything from care. */
export const handlesRecords = (user: DemoUser) => has(user, ['head-admin', 'branch-admin']);
const admins = (branch: BranchId) => DEMO_USERS.filter((u) => handlesRecords(u) && (u.assignments.some((a) => a.roleId === 'head-admin') || u.assignments.some((a) => a.branchId === branch)));

export const myRecordRequest = (user: DemoUser, store: CareStore) => [...store.recordRequests].reverse().find((x) => x.personId === user.personId);

export function requestMyRecord(user: DemoUser, personName: string, branchId: BranchId, store: CareStore, now: string): Result<RecordRequest> {
  if (!user.personId) return { ok: false, why: 'Sign in as a member to ask.' };
  const open = store.recordRequests.find((x) => x.personId === user.personId && x.status !== 'Reviewed');
  if (open) return { ok: false, why: 'Your request is already with the church.' };
  const rr: RecordRequest = { id: `rr-${stampId(now, store.recordRequests.length + 1)}`, personId: user.personId, personName, branchId, at: now, status: 'With Administration' };
  const alerts = admins(branchId).flatMap((a, i) => alert(a.id, '/care/records/requests', now, store.alerts.length + i));
  return { ok: true, store: { ...store, recordRequests: [...store.recordRequests, rr], alerts: [...store.alerts, ...alerts] }, value: rr };
}

export const recordRequestsFor = (user: DemoUser, store: CareStore) =>
  store.recordRequests.filter((x) => (handlesRecords(user) && (has(user, ['head-admin']) || user.assignments.some((a) => a.branchId === x.branchId))) || x.pastorId === user.id);

/** Administration passes it to the Resident Pastor, who reviews what may be shared. */
export function passToPastor(user: DemoUser, rr: RecordRequest, store: CareStore, now: string): Result<RecordRequest> {
  if (!handlesRecords(user) || rr.status !== 'With Administration') return { ok: false, why: 'You cannot pass this on.' };
  const pastor = rpOf(rr.branchId);
  if (!pastor) return { ok: false, why: 'This branch has no Resident Pastor to review it.' };
  const next: RecordRequest = { ...rr, status: 'With the pastor', passedBy: user.id, pastorId: pastor.id };
  return { ok: true, store: { ...store, recordRequests: store.recordRequests.map((x) => (x.id === rr.id ? next : x)), alerts: [...store.alerts, ...alert(pastor.id, '/care/my-care/team', now, store.alerts.length)] }, value: next };
}

export function markRecordReviewed(user: DemoUser, rr: RecordRequest, store: CareStore, now: string): Result<RecordRequest> {
  if (rr.pastorId !== user.id || rr.status !== 'With the pastor') return { ok: false, why: 'You cannot change this.' };
  const next: RecordRequest = { ...rr, status: 'Reviewed', doneAt: now };
  return { ok: true, store: { ...store, recordRequests: store.recordRequests.map((x) => (x.id === rr.id ? next : x)) }, value: next };
}
