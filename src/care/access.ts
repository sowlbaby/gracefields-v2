import { isLive } from '../settings/access';
import { BranchId, DemoUser } from '../settings/types';
import { AccessGrant, CareCase, CareConfig, CareRecord, CareStore, PrayerRequest, WelfareRequest } from './types';

/**
 * The one access rule for prayer and care. Deny by default.
 * Access is per record, never by title: being a pastor, minister or deacon opens nothing on its own.
 * SERVER: the API runs this same function on every read, list, count and search.
 */

export interface CareCtx {
  config: CareConfig;
  grants: AccessGrant[];
  now: string;
}

/** 'read' opens the content. 'list' shows only name, type, owner and next step. */
export type CareMode = 'read' | 'list';

const roles = (user: DemoUser) => user.assignments.filter((a) => isLive(a));
const holds = (user: DemoUser, roleId: string, branch?: BranchId) => roles(user).some((a) => a.roleId === roleId && (!branch || a.branchId === branch));

export const isResidentPastor = (user: DemoUser, branch?: BranchId) => holds(user, 'resident-pastor', branch);
/** Resident and associate pastors of the branch. */
export const isBranchPastor = (user: DemoUser, branch?: BranchId) => isResidentPastor(user, branch) || holds(user, 'associate-pastor', branch);
export const onPrayerTeam = (user: DemoUser, ctx: CareCtx, branch?: BranchId) =>
  Object.entries(ctx.config.prayerTeam).some(([b, ids]) => (!branch || b === branch) && (ids ?? []).includes(user.id));
export const isSafeguarding = (user: DemoUser, ctx: CareCtx) => [ctx.config.safeguardingLeadId, ctx.config.safeguardingDeputyId].includes(user.id);

/** A live grant for this person on this record (an invite, cover while away, emergency access or an overseer grant). */
export function hasGrant(user: DemoUser, recordId: string, ctx: CareCtx): boolean {
  return ctx.grants.some((g) => g.recordId === recordId && g.userId === user.id && g.from <= ctx.now && g.until > ctx.now);
}

function prayerAccess(user: DemoUser, r: PrayerRequest, ctx: CareCtx): boolean {
  if (hasGrant(user, r.id, ctx)) return true;
  // The person who asked sees their own named request (never notes; there are none on a request).
  if (r.privacy !== 'anonymous' && r.personId && user.personId === r.personId) return true;
  const owner = r.ownerId === user.id;
  const helper = r.helperIds.includes(user.id);
  switch (r.privacy) {
    case 'private':
      return user.id === r.sentTo || owner;
    case 'anonymous':
      // Until someone owns it, it waits with the Resident Pastor to assign.
      return owner || (!r.ownerId && isResidentPastor(user, r.branchId));
    case 'pastors':
      return owner || helper || isResidentPastor(user, r.branchId);
    case 'team':
      return owner || helper || isBranchPastor(user, r.branchId) || onPrayerTeam(user, ctx, r.branchId);
  }
}

function caseAccess(user: DemoUser, c: CareCase, ctx: CareCtx, mode: CareMode): boolean {
  if (c.leadId === user.id || c.supportIds.includes(user.id) || c.seniorIds.includes(user.id) || hasGrant(user, c.id, ctx)) return true;
  // The Resident Pastor has a branch overview of cases, without notes. Private cases stay with the people named on them.
  return mode === 'list' && c.privacy !== 'private' && isResidentPastor(user, c.branchId);
}

function welfareAccess(user: DemoUser, w: WelfareRequest, ctx: CareCtx, store?: Pick<CareStore, 'cases'>): boolean {
  if (w.requestedBy === user.id || hasGrant(user, w.id, ctx)) return true;
  const linked = w.caseId ? store?.cases.find((c) => c.id === w.caseId) : undefined;
  if (linked && (linked.leadId === user.id || linked.supportIds.includes(user.id))) return true;
  // Approvers: the Resident Pastor for the branch, the General Overseer above the branch limit. SERVER: from Settings.
  return isResidentPastor(user, w.branchId) || (w.level === 'hq' && holds(user, 'general-overseer'));
}

/**
 * Can this person see this record? Deny by default.
 * Journal: its owner, nobody else, ever. Safeguarding: the lead, deputy or chosen recipient, never anyone named in it.
 */
export function canViewCare(user: DemoUser | undefined, record: CareRecord | undefined, ctx: CareCtx, mode: CareMode = 'read', store?: Pick<CareStore, 'cases'>): boolean {
  if (!user || !record || user.status !== 'Active') return false;
  switch (record.kind) {
    case 'journal':
      return record.ownerId === user.id;
    case 'safeguarding':
      if (record.namedUserIds.includes(user.id)) return false;
      return record.recipientId === user.id || isSafeguarding(user, ctx);
    case 'prayer':
      return prayerAccess(user, record, ctx);
    case 'case':
      return caseAccess(user, record, ctx, mode);
    case 'welfare':
      return welfareAccess(user, record, ctx, store);
    default:
      return false;
  }
}

/** Only what this person may see. Counts, totals and search are built from this, so nothing hidden is ever counted. */
export function visibleCare<T extends CareRecord>(user: DemoUser | undefined, records: T[], ctx: CareCtx, mode: CareMode = 'read', store?: Pick<CareStore, 'cases'>): T[] {
  return records.filter((r) => canViewCare(user, r, ctx, mode, store));
}

/** Everything one person may see, across the care store. */
export function careFor(user: DemoUser | undefined, store: CareStore, ctx: CareCtx) {
  return {
    requests: visibleCare(user, store.requests, ctx),
    cases: visibleCare(user, store.cases, ctx, 'list'),
    caseContent: visibleCare(user, store.cases, ctx, 'read'),
    journal: visibleCare(user, store.journal, ctx),
    safeguarding: visibleCare(user, store.safeguarding, ctx),
    welfare: visibleCare(user, store.welfare, ctx, 'read', store),
  };
}

const HOURS_24 = 24 * 60 * 60 * 1000;

/**
 * Emergency access: a designated senior pastor opens one record in an urgent situation.
 * Lasts 24 hours, is logged, and alerts the owner and reviewer. Never opens safeguarding or a journal.
 */
export function emergencyAccess(user: DemoUser, record: CareRecord, reason: string, ctx: CareCtx): { ok: true; grant: AccessGrant; alert: string[] } | { ok: false; why: string } {
  if (!ctx.config.emergencyPastorIds.includes(user.id)) return { ok: false, why: 'Only a designated senior pastor can use emergency access.' };
  if (record.kind === 'safeguarding' || record.kind === 'journal') return { ok: false, why: 'Emergency access never opens this record.' };
  if (reason.trim().length < 10) return { ok: false, why: 'Give a reason of at least 10 characters.' };
  const until = new Date(new Date(ctx.now).getTime() + HOURS_24).toISOString();
  const owner = record.kind === 'prayer' ? record.ownerId ?? record.sentTo : record.kind === 'case' ? record.leadId : record.requestedBy;
  const alert = [owner, ctx.config.safeguardingLeadId].filter((x): x is string => !!x && x !== user.id);
  return { ok: true, grant: { id: `eg-${record.id}-${user.id}`, recordId: record.id, userId: user.id, kind: 'emergency', why: reason.trim(), from: ctx.now, until, by: user.id }, alert };
}
