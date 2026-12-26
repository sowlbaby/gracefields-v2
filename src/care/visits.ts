import { DemoUser } from '../settings/types';
import { canViewCare, CareCtx } from './access';
import { homeBranch, Result } from './requests';
import { CareAlert, CareStore, Visit, VisitKind, VisitResult } from './types';

/**
 * PC12: visits. The address shows only to the carers on that visit, and only until it is logged.
 * Arrived and Finished are a safety check: the lead is alerted if a visit is not finished.
 */

export const VISIT_RESULTS: VisitResult[] = ['Visited', 'Not home', 'Moved', 'Needs follow up'];
export const VISIT_KINDS: VisitKind[] = ['Hospital', 'Home', 'Bereavement', 'Other'];
/** After arriving, a visit not finished within this many hours alerts the lead. */
export const SAFETY_HOURS = 2;

/** A second person is suggested for home visits and for visits to a child or vulnerable adult. */
export const needsSecondPerson = (kind: VisitKind, vulnerable: boolean) => kind === 'Home' || vulnerable;

const put = (store: CareStore, v: Visit): CareStore => ({ ...store, visits: store.visits.map((x) => (x.id === v.id ? v : x)) });

/** Visits this person may see: they are on it, or they can open the linked case. */
export function canSeeVisit(user: DemoUser, v: Visit, store: CareStore, ctx: CareCtx) {
  if (v.carerIds.includes(user.id)) return true;
  const c = v.caseId ? store.cases.find((x) => x.id === v.caseId) : undefined;
  return !!c && canViewCare(user, c, ctx);
}

export const visitsFor = (user: DemoUser, store: CareStore, ctx: CareCtx) => store.visits.filter((v) => canSeeVisit(user, v, store, ctx)).sort((a, b) => a.when.localeCompare(b.when));

/** The address, for carers on the visit until it is logged. Everyone else sees only the place. */
export const addressFor = (user: DemoUser, v: Visit) => (v.carerIds.includes(user.id) && !v.result ? v.address : undefined);

export interface NewVisit {
  caseId?: string;
  personName: string;
  kind: VisitKind;
  place: string;
  address?: string;
  when: string;
  carerIds: string[];
  purpose: string;
  vulnerable: boolean;
}

export function planVisit(user: DemoUser, input: NewVisit, store: CareStore, ctx: CareCtx): Result<Visit> {
  if (!input.personName.trim()) return { ok: false, why: 'Who are you visiting?' };
  if (!input.place.trim()) return { ok: false, why: 'Where is the visit?' };
  if (!input.when) return { ok: false, why: 'When is the visit?' };
  const c = input.caseId ? store.cases.find((x) => x.id === input.caseId) : undefined;
  if (input.caseId && (!c || !canViewCare(user, c, ctx))) return { ok: false, why: 'Not found.' };
  const carerIds = Array.from(new Set([user.id, ...input.carerIds]));
  const v: Visit = { id: `vs-${ctx.now.replace(/\D/g, '').slice(0, 14)}-${store.visits.length + 1}`, caseId: input.caseId, branchId: c?.branchId ?? homeBranch(user), personName: input.personName.trim(), kind: input.kind, place: input.place.trim(), address: input.address?.trim() || undefined, when: new Date(input.when).toISOString(), carerIds, purpose: input.purpose.trim(), vulnerable: input.vulnerable, createdBy: user.id };
  return { ok: true, store: { ...store, visits: [...store.visits, v] }, value: v };
}

const onVisit = (user: DemoUser, v: Visit) => v.carerIds.includes(user.id) && !v.result;

export function arrive(user: DemoUser, v: Visit, store: CareStore, ctx: CareCtx): Result<Visit> {
  if (!onVisit(user, v) || v.arrivedAt) return { ok: false, why: 'Not found.' };
  const next = { ...v, arrivedAt: ctx.now };
  return { ok: true, store: put(store, next), value: next };
}

export function finish(user: DemoUser, v: Visit, store: CareStore, ctx: CareCtx): Result<Visit> {
  if (!onVisit(user, v) || !v.arrivedAt || v.finishedAt) return { ok: false, why: 'Not found.' };
  const next = { ...v, finishedAt: ctx.now };
  return { ok: true, store: put(store, next), value: next };
}

/** Log the result and the next date. The address is removed once the visit is logged. */
export function logVisit(user: DemoUser, v: Visit, result: VisitResult, nextDate: string | undefined, store: CareStore, ctx: CareCtx): Result<Visit> {
  if (!onVisit(user, v)) return { ok: false, why: 'Not found.' };
  const next: Visit = { ...v, result, nextDate: nextDate || undefined, finishedAt: v.finishedAt ?? ctx.now, address: undefined };
  let s = put(store, next);
  const c = v.caseId ? s.cases.find((x) => x.id === v.caseId) : undefined;
  if (c && canViewCare(user, c, ctx) && c.status !== 'Closed') {
    const step = result === 'Needs follow up' ? 'Follow up after the visit' : result === 'Visited' ? 'Next visit' : result === 'Not home' ? 'Try the visit again' : 'Find the new address';
    const updated = { ...c, nextStep: step, nextDate: nextDate || c.nextDate, history: [...(c.history ?? []), { at: ctx.now, by: user.id, action: `Visit logged: ${result}` }] };
    s = { ...s, cases: s.cases.map((x) => (x.id === c.id ? updated : x)) };
  }
  return { ok: true, store: s, value: next };
}

/** Visits arrived at but not finished in time: alert the lead once, with a neutral item. */
export function safetyCheck(store: CareStore, now: string): CareStore {
  const due = store.visits.filter((v) => v.arrivedAt && !v.finishedAt && !v.alerted && new Date(now).getTime() - new Date(v.arrivedAt).getTime() > SAFETY_HOURS * 3600000);
  if (!due.length) return store;
  const alerts: CareAlert[] = due.map((v) => {
    const lead = (v.caseId && store.cases.find((c) => c.id === v.caseId)?.leadId) || v.createdBy;
    return { id: `al-${v.id}`, userId: lead, at: now, path: '/care/visits' };
  });
  const ids = new Set(due.map((v) => v.id));
  return { ...store, visits: store.visits.map((v) => (ids.has(v.id) ? { ...v, alerted: true } : v)), alerts: [...alerts, ...store.alerts] };
}

/** Not finished in time, for the lead's screen. */
export const overdue = (v: Visit, now: string) => !!v.arrivedAt && !v.finishedAt && new Date(now).getTime() - new Date(v.arrivedAt).getTime() > SAFETY_HOURS * 3600000;
