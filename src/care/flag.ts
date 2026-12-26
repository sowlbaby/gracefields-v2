import { DemoUser } from '../settings/types';
import { isLive } from '../settings/access';
import { isBranchPastor } from './access';
import { createRequest, homeBranch, Result } from './requests';
import { CareCase, CareStore, CaseType, PrayerRequest, PrivacyLevel } from './types';

/**
 * PC9: Flag for care on a person's profile (pastors), and Tell a pastor (Homecell and group leaders).
 * Telling a pastor sends a concern; it gives no access to what follows.
 */

export type FlagKind = 'Prayer' | 'Visit' | 'Counselling' | 'Welfare';
export const FLAG_KINDS: FlagKind[] = ['Prayer', 'Visit', 'Counselling', 'Welfare'];
const CASE_TYPE: Record<Exclude<FlagKind, 'Prayer'>, CaseType> = { Visit: 'Hospital visit', Counselling: 'Counselling', Welfare: 'Welfare' };

export const canFlag = (user: DemoUser) => isBranchPastor(user) || user.assignments.some((a) => isLive(a) && a.roleId === 'minister');
export const canTellPastor = (user: DemoUser) => !canFlag(user) && user.assignments.some((a) => isLive(a) && ['homecell-leader', 'hod', 'assistant-hod'].includes(a.roleId));

export interface FlagInput {
  personId: string;
  personName: string;
  kind: FlagKind;
  reason: string;
  urgent: boolean;
  privacy: Exclude<PrivacyLevel, 'anonymous' | 'team'>;
}

function nextCaseRef(store: CareStore) {
  const n = Math.max(200, ...store.cases.map((c) => Number(c.ref.replace(/\D/g, '')) || 0)) + 1;
  return `CC-${String(n).padStart(4, '0')}`;
}

/** A pastor flags someone: a prayer request with them as owner, or a new case they lead. */
export function flagForCare(user: DemoUser, input: FlagInput, store: CareStore, now: string): Result<PrayerRequest | CareCase> {
  if (!canFlag(user)) return { ok: false, why: 'Only pastors and ministers can flag for care.' };
  const reason = input.reason.trim();
  if (!reason) return { ok: false, why: 'Give a short reason.' };
  const branchId = homeBranch(user);
  if (input.kind === 'Prayer') {
    const priv = input.privacy === 'private' && isBranchPastor(user, branchId);
    const res = createRequest(user, { personId: input.personId, personName: input.personName, anonymous: false, category: 'Other', text: reason, privacy: priv ? 'private' : 'pastors', sentTo: priv ? user.id : undefined, wantsContact: true, contactBy: 'Call', urgent: input.urgent, source: 'Pastor', branchId }, store, now);
    if (!res.ok) return res;
    // The pastor who flagged it cares for it.
    const r: PrayerRequest = { ...res.value, ownerId: user.id, acceptedAt: now, nextStep: 'Needs a call', nextDate: now.slice(0, 10) };
    return { ok: true, store: { ...res.store, requests: res.store.requests.map((x) => (x.id === r.id ? r : x)) }, value: r };
  }
  const c: CareCase = { kind: 'case', id: `cc-${now.replace(/\D/g, '').slice(0, 14)}`, ref: nextCaseRef(store), branchId, personId: input.personId, personName: input.personName, type: CASE_TYPE[input.kind], privacy: input.privacy, leadId: user.id, supportIds: [], seniorIds: [], urgent: input.urgent, status: 'New', nextStep: input.kind === 'Visit' ? 'Plan a visit' : 'Make first contact', nextDate: now.slice(0, 10), createdAt: now };
  return { ok: true, store: { ...store, cases: [c, ...store.cases] }, value: c };
}

/** A leader tells a pastor: a Pastors only request that waits with the Resident Pastor. The leader cannot open it. */
export function tellPastor(user: DemoUser, input: { personId: string; personName: string; concern: string }, store: CareStore, now: string): Result<PrayerRequest> {
  if (!canTellPastor(user)) return { ok: false, why: 'Not available.' };
  return createRequest(user, { personId: input.personId, personName: input.personName, anonymous: false, category: 'Other', text: input.concern, privacy: 'pastors', wantsContact: true, contactBy: 'Call', source: user.assignments.some((a) => a.roleId === 'homecell-leader') ? 'Homecell leader' : 'Ministry head', branchId: homeBranch(user) }, store, now);
}
